from pathlib import Path

from app.services.cv_storage import InvalidUpload, safe_display_name, validate_metadata


def test_safe_display_name_strips_paths() -> None:
    assert safe_display_name("../../etc/passwd.pdf") == "passwd.pdf"
    assert safe_display_name("..\\..\\windows\\cv.pdf") == "cv.pdf"
    assert safe_display_name(None) == "cv.pdf"
    assert safe_display_name("   ") == "cv.pdf"
    assert len(safe_display_name("a" * 400 + ".pdf")) == 255


def test_validate_metadata_requires_pdf_extension_and_type() -> None:
    validate_metadata("cv.pdf", "application/pdf")
    validate_metadata("cv.pdf", "application/octet-stream")
    for name, content_type in (
        ("cv.exe", "application/pdf"),
        ("cv.pdf", "text/plain"),
        ("cv.pdf", None),
    ):
        try:
            validate_metadata(name, content_type)
        except InvalidUpload:
            continue
        raise AssertionError(f"{name}/{content_type} should be rejected")


def test_storage_root_is_created_outside_web_roots(tmp_path: Path, monkeypatch) -> None:
    from app.core.config import get_settings

    settings = get_settings()
    monkeypatch.setattr(settings, "cv_storage_dir", tmp_path / "private")
    from app.services import cv_storage

    root = cv_storage.storage_root()
    assert root.is_dir()
    assert "frontend" not in str(root)
