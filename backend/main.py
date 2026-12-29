from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from io import BytesIO
import pandas as pd
import json
import uuid
import time

app = FastAPI(
    title="Statly API",
    description="Backend aplikasi analisis statistika",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_ROWS = 100_000
MAX_COLUMNS = 100
DATASET_TTL = 1800

# Penyimpanan sementara di RAM
datasets = {}


def cleanup_datasets():
    now = time.time()

    expired = [
        key for key, value in datasets.items()
        if now - value["created_at"] > DATASET_TTL
    ]

    for key in expired:
        del datasets[key]


@app.get("/api/health")
def health_check():
    return {
        "status": "online",
        "app": "Statly",
        "message": "Backend Statly berjalan!"
    }


@app.post("/api/upload")
async def upload_dataset(file: UploadFile = File(...)):
    cleanup_datasets()

    filename = file.filename or ""
    extension = filename.lower().rsplit(".", 1)[-1]

    if extension not in ["csv", "xlsx"]:
        raise HTTPException(
            status_code=400,
            detail="Format file harus CSV atau XLSX."
        )

    content = await file.read(MAX_FILE_SIZE + 1)

    if not content:
        raise HTTPException(status_code=400, detail="File kosong.")

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Ukuran file maksimal 10 MB."
        )

    try:
        buffer = BytesIO(content)

        if extension == "csv":
            try:
                df = pd.read_csv(
                    buffer,
                    sep=None,
                    engine="python",
                    encoding="utf-8-sig",
                    nrows=MAX_ROWS + 1
                )
            except UnicodeDecodeError:
                buffer.seek(0)
                df = pd.read_csv(
                    buffer,
                    sep=None,
                    engine="python",
                    encoding="latin1",
                    nrows=MAX_ROWS + 1
                )
        else:
            df = pd.read_excel(
                buffer,
                engine="openpyxl",
                nrows=MAX_ROWS + 1
            )

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="File tidak dapat dibaca. Periksa format dan isi file."
        )

    if df.empty:
        raise HTTPException(
            status_code=400,
            detail="Dataset tidak memiliki data."
        )

    if len(df) > MAX_ROWS:
        raise HTTPException(
            status_code=400,
            detail=f"Dataset maksimal {MAX_ROWS:,} baris."
        )

    if len(df.columns) > MAX_COLUMNS:
        raise HTTPException(
            status_code=400,
            detail=f"Dataset maksimal {MAX_COLUMNS} kolom."
        )

    if df.columns.duplicated().any():
        raise HTTPException(
            status_code=400,
            detail="Nama kolom tidak boleh duplikat."
        )

    # Batasi jumlah dataset sementara agar RAM server terjaga
    if df.memory_usage(deep=True).sum() > 100 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Ukuran dataset setelah dibaca terlalu besar."
        )

    if len(datasets) >= 5:
        oldest = min(
            datasets,
            key=lambda key: datasets[key]["created_at"]
        )
        del datasets[oldest]

    dataset_id = str(uuid.uuid4())

    datasets[dataset_id] = {
        "data": df,
        "filename": filename,
        "created_at": time.time()
    }

    preview = json.loads(
        df.head(20).to_json(
            orient="records",
            date_format="iso"
        )
    )

    return {
        "success": True,
        "dataset_id": dataset_id,
        "filename": filename,
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "columns": [
            {
                "name": str(column),
                "type": str(df[column].dtype)
            }
            for column in df.columns
        ],
        "preview": preview,
        "message": "Dataset berhasil diunggah dan dibaca."
    }


class DescriptiveRequest(BaseModel):
    dataset_id: str
    columns: list[str]



class VariableNamesRequest(BaseModel):
    dataset_id: str
    variable_names: dict[str, str]


@app.post("/api/variables")
def save_variable_names(request: VariableNamesRequest):
    cleanup_datasets()

    dataset = datasets.get(request.dataset_id)

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset tidak ditemukan atau sudah kedaluwarsa. Silakan upload ulang."
        )

    available_columns = [str(column) for column in dataset["data"].columns]

    if set(request.variable_names.keys()) != set(available_columns):
        raise HTTPException(
            status_code=400,
            detail="Nama variabel harus diberikan untuk seluruh kolom dataset."
        )

    names = {}

    for column in available_columns:
        name = request.variable_names[column]

        if not isinstance(name, str) or not name.strip():
            raise HTTPException(
                status_code=400,
                detail=f"Nama variabel {column} tidak boleh kosong."
            )

        if len(name.strip()) > 100:
            raise HTTPException(
                status_code=400,
                detail=f"Nama variabel {column} maksimal 100 karakter."
            )

        names[column] = name.strip()

    if len(set(name.casefold() for name in names.values())) != len(names):
        raise HTTPException(
            status_code=400,
            detail="Nama variabel tidak boleh sama."
        )

    dataset["variable_names"] = names

    return {
        "success": True,
        "dataset_id": request.dataset_id,
        "variable_names": names,
        "message": "Nama variabel berhasil disimpan sementara."
    }


@app.post("/api/descriptive")
def descriptive_statistics(request: DescriptiveRequest):
    cleanup_datasets()

    dataset = datasets.get(request.dataset_id)

    if not dataset:
        raise HTTPException(
            status_code=404,
            detail="Dataset tidak ditemukan atau sudah kedaluwarsa. Upload ulang file."
        )

    df = dataset["data"]

    if not request.columns:
        raise HTTPException(
            status_code=400,
            detail="Pilih minimal satu variabel."
        )

    if len(request.columns) != len(set(request.columns)):
        raise HTTPException(
            status_code=400,
            detail="Variabel tidak boleh dipilih dua kali."
        )

    results = {}

    for column in request.columns:
        if column not in df.columns:
            raise HTTPException(
                status_code=400,
                detail=f"Kolom {column} tidak ditemukan."
            )

        if not pd.api.types.is_numeric_dtype(df[column]):
            raise HTTPException(
                status_code=400,
                detail=f"Kolom {column} bukan data numerik."
            )

        series = pd.to_numeric(
            df[column],
            errors="coerce"
        ).dropna()

        if series.empty:
            raise HTTPException(
                status_code=400,
                detail=f"Kolom {column} tidak memiliki data numerik."
            )

        modes = series.mode().tolist()

        def safe_number(value):
            if pd.isna(value):
                return None
            return float(value)

        results[column] = {
            "count": int(series.count()),
            "sum": safe_number(series.sum()),
            "mean": safe_number(series.mean()),
            "median": safe_number(series.median()),
            "mode": json.loads(
                pd.Series(modes).to_json(orient="values")
            ),
            "std_dev": safe_number(series.std()),
            "variance": safe_number(series.var()),
            "minimum": safe_number(series.min()),
            "maximum": safe_number(series.max()),
            "range": safe_number(
                series.max() - series.min()
            )
        }

    return {
        "success": True,
        "filename": dataset["filename"],
        "statistics": results,
        "message": "Statistik deskriptif berhasil dihitung."
    }


# ==========================================
# KORELASI DAN REGRESI LINEAR
# ==========================================

from scipy import stats
import statsmodels.api as sm
from pydantic import Field


class AnalysisRequest(BaseModel):
    dataset_id: str
    x_columns: list[str]
    y_column: str
    alpha: float = Field(default=0.05, ge=0.05, le=0.50)


def clean_number(value):
    if value is None:
        return None

    try:
        number = float(value)
        if not pd.notna(number) or not abs(number) < float("inf"):
            return None
        return number
    except (TypeError, ValueError):
        return None


@app.post("/api/analysis")
def correlation_regression(request: AnalysisRequest):
    cleanup_datasets()

    dataset = datasets.get(request.dataset_id)

    if not dataset:
        raise HTTPException(
            status_code=404,
            detail="Dataset tidak ditemukan atau sudah kedaluwarsa. Upload ulang."
        )

    df = dataset["data"]

    if not request.x_columns:
        raise HTTPException(
            status_code=400,
            detail="Pilih minimal satu variabel X."
        )

    if len(request.x_columns) != len(set(request.x_columns)):
        raise HTTPException(
            status_code=400,
            detail="Variabel X tidak boleh duplikat."
        )

    if request.y_column in request.x_columns:
        raise HTTPException(
            status_code=400,
            detail="Variabel Y tidak boleh sama dengan variabel X."
        )

    selected = request.x_columns + [request.y_column]

    for column in selected:
        if column not in df.columns:
            raise HTTPException(
                status_code=400,
                detail=f"Kolom {column} tidak ditemukan."
            )

        if not pd.api.types.is_numeric_dtype(df[column]):
            raise HTTPException(
                status_code=400,
                detail=f"Kolom {column} harus berupa data numerik."
            )

    if round(request.alpha * 100) % 5 != 0:
        raise HTTPException(
            status_code=400,
            detail="Alpha harus menggunakan kelipatan 5%."
        )

    data = df[selected].apply(
        pd.to_numeric,
        errors="coerce"
    ).replace([float("inf"), float("-inf")], float("nan")).dropna()

    if len(data) < 3:
        raise HTTPException(
            status_code=400,
            detail="Minimal diperlukan 3 observasi lengkap."
        )

    y = data[request.y_column]
    x = data[request.x_columns]

    if y.nunique() < 2:
        raise HTTPException(
            status_code=400,
            detail="Variabel Y tidak memiliki variasi."
        )

    for column in request.x_columns:
        if x[column].nunique() < 2:
            raise HTTPException(
                status_code=400,
                detail=f"Variabel {column} tidak memiliki variasi."
            )

    if len(data) <= len(request.x_columns) + 1:
        raise HTTPException(
            status_code=400,
            detail="Jumlah observasi tidak cukup untuk regresi."
        )

    # KORELASI
    correlations = {}

    for column in request.x_columns:
        pearson = stats.pearsonr(x[column], y)
        spearman = stats.spearmanr(x[column], y)

        correlations[column] = {
            "pearson": {
                "coefficient": clean_number(pearson.statistic),
                "p_value": clean_number(pearson.pvalue)
            },
            "spearman": {
                "coefficient": clean_number(spearman.statistic),
                "p_value": clean_number(spearman.pvalue)
            }
        }

    # REGRESI LINEAR
    x_constant = sm.add_constant(x, has_constant="add")
    model = sm.OLS(y, x_constant).fit()

    confidence = model.conf_int(alpha=request.alpha)

    coefficients = {}

    for name in model.params.index:
        coefficients[str(name)] = {
            "coefficient": clean_number(model.params[name]),
            "std_error": clean_number(model.bse[name]),
            "t_statistic": clean_number(model.tvalues[name]),
            "p_value": clean_number(model.pvalues[name]),
            "ci_lower": clean_number(confidence.loc[name, 0]),
            "ci_upper": clean_number(confidence.loc[name, 1])
        }

    return {
        "success": True,
        "filename": dataset["filename"],
        "dependent_variable": request.y_column,
        "independent_variables": request.x_columns,
        "variable_names": dataset.get("variable_names", {}),
        "dependent_variable_name": dataset.get("variable_names", {}).get(
            request.y_column, request.y_column
        ),
        "independent_variable_names": {
            column: dataset.get("variable_names", {}).get(column, column)
            for column in request.x_columns
        },
        "observations": int(len(data)),
        "alpha": request.alpha,
        "correlation": correlations,
        "regression": {
            "method": "Ordinary Least Squares (OLS)",
            "equation": {
                "intercept": clean_number(model.params["const"]),
                "coefficients": {
                    column: clean_number(model.params[column])
                    for column in request.x_columns
                }
            },
            "coefficients": coefficients,
            "r": clean_number(model.rsquared ** 0.5),
            "r_squared": clean_number(model.rsquared),
            "adjusted_r_squared": clean_number(model.rsquared_adj),
            "f_statistic": clean_number(model.fvalue),
            "f_p_value": clean_number(model.f_pvalue),
            "df_model": clean_number(model.df_model),
            "df_residual": clean_number(model.df_resid),
            "residual_std_error": clean_number(model.mse_resid ** 0.5)
        },
        "message": "Analisis korelasi dan regresi berhasil."
    }



# ==========================================
# UJI ASUMSI KLASIK REGRESI
# ==========================================

@app.post("/api/assumptions")
def regression_assumptions(request: AnalysisRequest):
    # Memakai validasi yang sama dengan analisis regresi utama.
    correlation_regression(request)

    dataset = datasets[request.dataset_id]
    df = dataset["data"]
    selected = request.x_columns + [request.y_column]

    data = df[selected].apply(
        pd.to_numeric, errors="coerce"
    ).replace(
        [float("inf"), float("-inf")], float("nan")
    ).dropna()

    y = data[request.y_column]
    x = data[request.x_columns]
    x_constant = sm.add_constant(x, has_constant="add")

    model = sm.OLS(y, x_constant).fit()
    residuals = model.resid
    alpha = request.alpha

    # 1. NORMALITAS RESIDUAL: SHAPIRO-WILK
    shapiro_stat, shapiro_p = stats.shapiro(residuals)

    # 2. MULTIKOLINEARITAS: TOLERANCE DAN VIF
    from statsmodels.stats.outliers_influence import variance_inflation_factor

    vif_results = {}

    for index, column in enumerate(request.x_columns, start=1):
        try:
            vif_value = float(
                variance_inflation_factor(x_constant.values, index)
            )
            tolerance = 1 / vif_value if vif_value > 0 else None
        except Exception:
            vif_value = None
            tolerance = None

        passed = bool(
            vif_value is not None
            and tolerance is not None
            and vif_value < 10
            and tolerance > 0.1
        )

        vif_results[column] = {
            "vif": clean_number(vif_value),
            "tolerance": clean_number(tolerance),
            "passed": passed
        }

    # 3. HETEROSKEDASTISITAS: GLEJSER
    absolute_residuals = pd.Series(
        abs(residuals), index=data.index
    )

    glejser_model = sm.OLS(
        absolute_residuals, x_constant
    ).fit()

    glejser_results = {}

    for column in request.x_columns:
        p_value = float(glejser_model.pvalues[column])

        glejser_results[column] = {
            "coefficient": clean_number(
                glejser_model.params[column]
            ),
            "p_value": clean_number(p_value),
            "passed": bool(p_value > alpha)
        }

    glejser_passed = all(
        item["passed"] for item in glejser_results.values()
    )

    # 4. AUTOKORELASI: DURBIN-WATSON
    dw_value = float(
        sm.stats.stattools.durbin_watson(residuals)
    )

    normality_passed = bool(shapiro_p > alpha)

    return {
        "success": True,
        "filename": dataset["filename"],
        "observations": int(len(data)),
        "alpha": alpha,

        "normality": {
            "method": "Shapiro-Wilk",
            "statistic": clean_number(shapiro_stat),
            "p_value": clean_number(shapiro_p),
            "passed": normality_passed
        },

        "multicollinearity": {
            "method": "Tolerance dan VIF",
            "variables": vif_results,
            "passed": all(
                item["passed"] for item in vif_results.values()
            ),
            "criteria": "Tolerance > 0,10 dan VIF < 10"
        },

        "heteroskedasticity": {
            "method": "Glejser",
            "variables": glejser_results,
            "passed": glejser_passed
        },

        "autocorrelation": {
            "method": "Durbin-Watson",
            "statistic": clean_number(dw_value),
            "note": (
                "Keputusan formal memerlukan nilai dL dan dU "
                "berdasarkan jumlah observasi dan variabel bebas. "
                "Interpretasikan dengan hati-hati untuk data cross-sectional."
            )
        },

        "message": "Uji asumsi klasik berhasil dihitung."
    }


# ==========================================
# GENERATOR HIPOTESIS PENELITIAN
# ==========================================

class HypothesisRequest(BaseModel):
    dataset_id: str
    x_columns: list[str]
    y_column: str
    alpha: float = Field(default=0.05, ge=0.05, le=0.50)


@app.post("/api/hypotheses")
def generate_hypotheses(request: HypothesisRequest):
    cleanup_datasets()

    dataset = datasets.get(request.dataset_id)

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset tidak ditemukan atau sudah kedaluwarsa. Upload ulang."
        )

    available_columns = list(dataset["data"].columns)

    if not request.x_columns:
        raise HTTPException(
            status_code=400,
            detail="Pilih minimal satu variabel X."
        )

    if len(request.x_columns) != len(set(request.x_columns)):
        raise HTTPException(
            status_code=400,
            detail="Variabel X tidak boleh duplikat."
        )

    if request.y_column in request.x_columns:
        raise HTTPException(
            status_code=400,
            detail="Variabel Y tidak boleh sama dengan variabel X."
        )

    for column in request.x_columns + [request.y_column]:
        if column not in available_columns:
            raise HTTPException(
                status_code=400,
                detail=f"Kolom {column} tidak ditemukan."
            )

    if round(request.alpha * 100) % 5 != 0:
        raise HTTPException(
            status_code=400,
            detail="Alpha harus menggunakan kelipatan 5%."
        )

    names = dataset.get("variable_names", {})

    y_name = names.get(request.y_column, request.y_column)
    x_names = {
        column: names.get(column, column)
        for column in request.x_columns
    }

    partial = []

    for column in request.x_columns:
        x_name = x_names[column]

        partial.append({
            "variable": column,
            "variable_name": x_name,
            "h0": (
                f"Tidak terdapat pengaruh signifikan {x_name} "
                f"terhadap {y_name}."
            ),
            "h1": (
                f"Terdapat pengaruh signifikan {x_name} "
                f"terhadap {y_name}."
            ),
            "decision_rule": {
                "reject_h0": (
                    f"Jika nilai Sig. <= {request.alpha} "
                    "atau |t hitung| >= t tabel."
                ),
                "fail_to_reject_h0": (
                    f"Jika nilai Sig. > {request.alpha} "
                    "atau |t hitung| < t tabel."
                )
            }
        })

    combined_names = ", ".join(x_names.values())

    simultaneous = {
        "h0": (
            f"Tidak terdapat pengaruh signifikan {combined_names} "
            f"secara bersama-sama terhadap {y_name}."
        ),
        "h1": (
            f"Terdapat pengaruh signifikan {combined_names} "
            f"secara bersama-sama terhadap {y_name}."
        ),
        "decision_rule": {
            "reject_h0": (
                f"Jika nilai Sig. <= {request.alpha} "
                "atau F hitung >= F tabel."
            ),
            "fail_to_reject_h0": (
                f"Jika nilai Sig. > {request.alpha} "
                "atau F hitung < F tabel."
            )
        }
    }

    return {
        "success": True,
        "dependent_variable": y_name,
        "independent_variables": x_names,
        "alpha": request.alpha,
        "partial_hypotheses": partial,
        "simultaneous_hypothesis": simultaneous,
        "message": "Hipotesis penelitian berhasil dibuat."
    }


# ==========================================
# GENERATOR KESIMPULAN PENELITIAN
# ==========================================

class ConclusionRequest(BaseModel):
    dataset_id: str
    x_columns: list[str]
    y_column: str
    alpha: float = Field(default=0.05, ge=0.05, le=0.50)


@app.post("/api/conclusions")
def generate_conclusions(request: ConclusionRequest):
    from scipy.stats import t as t_distribution
    from scipy.stats import f as f_distribution

    # Gunakan kembali hasil analisis statistik yang sudah ada
    analysis = correlation_regression(
        AnalysisRequest(
            dataset_id=request.dataset_id,
            x_columns=request.x_columns,
            y_column=request.y_column,
            alpha=request.alpha
        )
    )

    alpha = request.alpha
    y_name = analysis["dependent_variable_name"]
    x_names = analysis["independent_variable_names"]

    correlation = analysis["correlation"]
    regression = analysis["regression"]

    r = regression["r"]
    r_squared = regression["r_squared"]
    adjusted_r_squared = regression["adjusted_r_squared"]

    f_stat = regression["f_statistic"]
    f_p_value = regression["f_p_value"]

    df_model = int(regression["df_model"])
    df_residual = int(regression["df_residual"])

    def fmt(value, digits=2):
        return f"{value:.{digits}f}".replace(".", ",")

    def fmt_p(value):
        if value < 0.001:
            return "< 0,001"
        return fmt(value, 3)

    def join_indonesian(items):
        items = list(items)
        if len(items) == 0:
            return ""
        if len(items) == 1:
            return items[0]
        if len(items) == 2:
            return f"{items[0]} dan {items[1]}"
        return ", ".join(items[:-1]) + ", dan " + items[-1]

    x_names_text = join_indonesian(x_names.values())

    def interpret_correlation(value):
        value = abs(value)

        if value < 0.20:
            return "sangat rendah"
        elif value < 0.40:
            return "rendah"
        elif value < 0.60:
            return "sedang"
        elif value < 0.80:
            return "kuat"
        return "sangat kuat"

    # ==========================================
    # 1. ANALISIS KORELASI
    # ==========================================

    correlation_results = []
    correlation_texts = []

    for column in request.x_columns:
        pearson = correlation[column]["pearson"]
        coefficient = pearson["coefficient"]
        p_value = pearson["p_value"]

        strength = interpret_correlation(coefficient)

        direction = (
            "positif" if coefficient >= 0 else "negatif"
        )

        result = {
            "variable": column,
            "variable_name": x_names[column],
            "coefficient": coefficient,
            "p_value": p_value,
            "strength": strength,
            "direction": direction
        }

        correlation_results.append(result)

        correlation_texts.append(
            f"Variabel {x_names[column]} memiliki hubungan "
            f"{direction} dengan {y_name}, dengan nilai "
            f"korelasi Pearson sebesar {fmt(coefficient)} "
            f"yang termasuk kategori {strength}."
        )

    correlation_section = (
        "Berdasarkan hasil analisis korelasi Pearson, "
        + " ".join(correlation_texts)
        + f" Secara bersama-sama, nilai koefisien korelasi berganda "
        f"(R) sebesar {fmt(r)} menunjukkan hubungan "
        f"{interpret_correlation(r)} antara seluruh variabel bebas "
        f"dan {y_name}."
    )

    # ==========================================
    # 2. KOEFISIEN DETERMINASI
    # ==========================================

    determination_section = (
        f"Nilai R Square sebesar {fmt(r_squared)} atau "
        f"{fmt(r_squared * 100, 2)}% menunjukkan bahwa variasi "
        f"{y_name} sebesar {fmt(r_squared * 100, 2)}% dapat "
        f"dijelaskan secara bersama-sama oleh "
        f"{x_names_text}. Sementara itu, sebesar "
        f"{fmt((1 - r_squared) * 100, 2)}% sisanya berkaitan "
        f"dengan faktor-faktor lain di luar model penelitian. "
        f"Nilai Adjusted R Square sebesar "
        f"{fmt(adjusted_r_squared)} atau "
        f"{fmt(adjusted_r_squared * 100, 2)}%."
    )

    # ==========================================
    # 3. ANALISIS REGRESI LINEAR
    # ==========================================

    intercept = regression["equation"]["intercept"]
    coefficients = regression["equation"]["coefficients"]

    equation_parts = [fmt(intercept)]

    for column in request.x_columns:
        coefficient = coefficients[column]
        sign = "+" if coefficient >= 0 else "-"
        equation_parts.append(
            f"{sign} {fmt(abs(coefficient))}({column})"
        )

    equation = f"{y_name} = " + " ".join(
        [
            equation_parts[0]
        ] + [
            f"{'+' if coefficients[column] >= 0 else '-'} "
            f"{fmt(abs(coefficients[column]))}({x_names[column]})"
            for column in request.x_columns
        ]
    )

    regression_results = []
    regression_texts = []

    for column in request.x_columns:
        coefficient = regression["coefficients"][column]["coefficient"]
        variable_name = x_names[column]

        direction = (
            "kenaikan" if coefficient >= 0 else "penurunan"
        )

        regression_results.append({
            "variable": column,
            "variable_name": variable_name,
            "coefficient": coefficient
        })

        regression_texts.append(
            f"Koefisien regresi {variable_name} sebesar "
            f"{fmt(coefficient)} menunjukkan bahwa dengan "
            f"asumsi variabel bebas lainnya tetap, setiap "
            f"kenaikan satu satuan {variable_name} berkaitan "
            f"dengan {direction} nilai prediksi {y_name} "
            f"sebesar {fmt(abs(coefficient))} satuan."
        )

    regression_section = (
        f"Persamaan regresi linear berganda yang diperoleh "
        f"adalah {equation}. Nilai konstanta sebesar "
        f"{fmt(intercept)} menunjukkan nilai prediksi "
        f"{y_name} ketika seluruh variabel bebas bernilai nol. "
        + " ".join(regression_texts)
    )

    # ==========================================
    # 4. UJI F (SIMULTAN)
    # ==========================================

    f_critical = float(
        f_distribution.ppf(1 - alpha, df_model, df_residual)
    )

    f_significant = f_p_value <= alpha

    f_decision = (
        "H0 ditolak dan H1 diterima"
        if f_significant
        else "H0 tidak ditolak"
    )

    simultaneous_section = (
        f"Berdasarkan hasil uji F, diperoleh nilai F hitung "
        f"sebesar {fmt(f_stat)} dan nilai F tabel sebesar "
        f"{fmt(f_critical)}. Nilai signifikansi sebesar "
        f"{fmt_p(f_p_value)}. Karena nilai signifikansi "
        f"{'lebih kecil atau sama dengan' if f_significant else 'lebih besar dari'} "
        f"alpha {fmt(alpha)}, maka {f_decision}. "
        f"Dengan demikian, variabel "
        f"{x_names_text} secara bersama-sama "
        f"{'berpengaruh signifikan' if f_significant else 'tidak terbukti berpengaruh signifikan'} "
        f"terhadap {y_name}."
    )

    # ==========================================
    # 5. UJI T (PARSIAL)
    # ==========================================

    t_critical = float(
        t_distribution.ppf(1 - alpha / 2, df_residual)
    )

    partial_results = []
    partial_texts = []

    for column in request.x_columns:
        result = regression["coefficients"][column]

        t_stat = result["t_statistic"]
        p_value = result["p_value"]
        coefficient = result["coefficient"]

        significant = p_value <= alpha

        decision = (
            "H0 ditolak dan H1 diterima"
            if significant
            else "H0 tidak ditolak"
        )

        effect = (
            "berpengaruh positif dan signifikan"
            if significant and coefficient > 0
            else "berpengaruh negatif dan signifikan"
            if significant and coefficient < 0
            else "tidak berpengaruh signifikan"
        )

        variable_name = x_names[column]

        partial_results.append({
            "variable": column,
            "variable_name": variable_name,
            "t_statistic": t_stat,
            "t_critical": t_critical,
            "p_value": p_value,
            "significant": significant,
            "decision": decision,
            "effect": effect
        })

        partial_texts.append(
            f"Variabel {variable_name} memperoleh nilai t hitung "
            f"sebesar {fmt(t_stat)} dengan nilai signifikansi "
            f"{fmt_p(p_value)}. "
            f"{decision}. Dengan demikian, {variable_name} "
            f"{effect} terhadap {y_name}."
        )

    partial_section = " ".join(partial_texts)

    # ==========================================
    # 6. KESIMPULAN AKHIR
    # ==========================================

    significant_variables = [
        item["variable_name"]
        for item in partial_results
        if item["significant"]
    ]

    insignificant_variables = [
        item["variable_name"]
        for item in partial_results
        if not item["significant"]
    ]

    simultaneous_summary = (
        f"diperoleh nilai F hitung sebesar {fmt(f_stat)} dan "
        f"F tabel sebesar {fmt(f_critical)}, dengan nilai "
        f"signifikansi {fmt_p(f_p_value)}. Karena nilai "
        f"signifikansi {'lebih kecil atau sama dengan' if f_significant else 'lebih besar dari'} "
        f"alpha {fmt(alpha)}, maka {f_decision}. "
        f"Hal ini menunjukkan bahwa variabel {x_names_text} "
        f"{'berpengaruh signifikan' if f_significant else 'tidak terbukti berpengaruh signifikan'} "
        f"secara bersama-sama terhadap {y_name}."
    )

    partial_detail_texts = []

    for item in partial_results:
        partial_detail_texts.append(
            f"Variabel {item['variable_name']} memperoleh "
            f"t hitung sebesar {fmt(item['t_statistic'])} "
            f"dan t tabel sebesar {fmt(t_critical)}, "
            f"dengan nilai signifikansi {fmt_p(item['p_value'])}. "
            f"{item['decision']}. Dengan demikian, "
            f"{item['variable_name']} {item['effect']} "
            f"terhadap {y_name}."
        )

    overall_section = (
        f"Berdasarkan hasil uji F, {simultaneous_summary} "
        f"Selanjutnya, berdasarkan hasil uji t secara parsial, "
        f"{' '.join(partial_detail_texts)}"
    )

    return {
        "success": True,
        "filename": analysis["filename"],
        "observations": analysis["observations"],
        "alpha": alpha,
        "dependent_variable": y_name,
        "independent_variables": x_names,
        "correlation": {
            "multiple_r": r,
            "multiple_r_strength": interpret_correlation(r),
            "results": correlation_results,
            "conclusion": correlation_section
        },
        "determination": {
            "r_squared": r_squared,
            "r_squared_percentage": r_squared * 100,
            "adjusted_r_squared": adjusted_r_squared,
            "conclusion": determination_section
        },
        "regression": {
            "equation": equation,
            "intercept": intercept,
            "coefficients": regression_results,
            "conclusion": regression_section
        },
        "f_test": {
            "f_statistic": f_stat,
            "f_critical": f_critical,
            "p_value": f_p_value,
            "significant": f_significant,
            "decision": f_decision,
            "conclusion": simultaneous_section
        },
        "t_test": {
            "t_critical": t_critical,
            "results": partial_results,
            "conclusion": partial_section
        },
        "overall_conclusion": overall_section,
        "message": "Kesimpulan penelitian berhasil dibuat."
    }
