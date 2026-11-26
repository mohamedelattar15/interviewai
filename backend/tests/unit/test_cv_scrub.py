from app.services.cv_scrub import scrub_identifiers


def test_scrub_removes_emails_phones_urls_and_streets() -> None:
    text = (
        "Contact: amina.b@example.com | +212 6 12 34 56 78 | https://github.com/amina\n"
        "12 rue des Écoles, Casablanca\n"
        "linkedin.com/in/amina-benali"
    )
    cleaned = scrub_identifiers(text)
    assert "example.com" not in cleaned
    assert "6 12 34 56 78" not in cleaned
    assert "github.com" not in cleaned
    assert "rue des Écoles" not in cleaned
    assert "amina-benali" not in cleaned


def test_scrub_removes_international_phone_formats() -> None:
    for phone in ("06 12 34 56 78", "0612345678", "+33 6 12 34 56 78", "+1 (555) 010-9999"):
        assert phone not in scrub_identifiers(f"Téléphone {phone} fin")


def test_scrub_removes_known_name_and_keeps_content() -> None:
    text = "AMINA Benali\nDéveloppeuse Python\nExpérience: 3 ans avec Django"
    cleaned = scrub_identifiers(text, name="Amina Benali")
    assert "Amina" not in cleaned
    assert "Benali" not in cleaned
    assert "Développeuse Python" in cleaned
    assert "Django" in cleaned


def test_scrub_keeps_date_ranges() -> None:
    text = "2022-2024 Développeuse backend, Exemple SA\n2019 Master informatique"
    cleaned = scrub_identifiers(text)
    assert "2022-2024" in cleaned
    assert "2019" in cleaned


def test_scrub_keeps_ordinary_text_unchanged() -> None:
    text = "Développeur backend, 5 ans d'expérience, Python et PostgreSQL."
    assert scrub_identifiers(text) == text
