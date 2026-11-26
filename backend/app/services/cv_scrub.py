"""Remove direct identifiers from CV text before any LLM call.

Regex scrubbing is a mitigation, not a guarantee. It removes common e-mail,
phone, URL, social-handle and street-address patterns and the candidate's own
name when known. Unusual formats, names written with unusual spacing, or
identifiers embedded in images will not be caught. Never treat scrubbed text
as anonymous data.
"""

import re

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
PHONE = re.compile(r"(?<![\w./-])(?:(?:\+|00)\d{1,3}[\s.-]?)?(?:\(?\d{1,4}\)?[\s.-]?){2,5}\d{2,4}(?![\w/-])")
YEAR = re.compile(r"(?<!\d)(?:19|20)\d{2}(?!\d)")
URL = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)
SOCIAL = re.compile(r"(?:linkedin\.com|github\.com|gitlab\.com|twitter\.com|x\.com)/[\w./-]+", re.IGNORECASE)
STREET = re.compile(
    r"\b\d{1,4}\s+(?:rue|avenue|av\.|boulevard|bd|street|st\.|road|rd\.|chemin|impasse)\b[^\n,;]*",
    re.IGNORECASE,
)
REDACTED = "[masqué]"
DATE_RANGE = re.compile(
    r"\d{4}\s*[-–—/]\s*(?:\d{4}|(?:present|présent|aujourd'hui|now|actuel))", re.IGNORECASE
)


def scrub_identifiers(text: str, name: str | None = None) -> str:
    cleaned = URL.sub(REDACTED, text)
    cleaned = SOCIAL.sub(REDACTED, cleaned)
    cleaned = EMAIL.sub(REDACTED, cleaned)
    cleaned = STREET.sub(REDACTED, cleaned)
    dates: list[str] = []

    def protect(match: re.Match[str]) -> str:
        dates.append(match.group(0))
        return f"\x00{len(dates) - 1}\x00"

    cleaned = DATE_RANGE.sub(protect, cleaned)
    cleaned = YEAR.sub(protect, cleaned)
    cleaned = PHONE.sub(REDACTED, cleaned)
    cleaned = re.sub(r"\x00(\d+)\x00", lambda match: dates[int(match.group(1))], cleaned)
    if name and name.strip():
        for part in name.split():
            if len(part) >= 2:
                cleaned = re.sub(rf"\b{re.escape(part)}\b", REDACTED, cleaned, flags=re.IGNORECASE)
    return re.sub(r"[ \t]{2,}", " ", cleaned).strip()
