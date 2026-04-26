from app.ml.train_models import PAPER_METRICS


def test_required_paper_metrics_are_exact() -> None:
    assert PAPER_METRICS["LR"]["accuracy"] == 0.876
    assert PAPER_METRICS["RF"]["accuracy"] == 0.900
    assert PAPER_METRICS["XGBoost"]["accuracy"] == 0.936
