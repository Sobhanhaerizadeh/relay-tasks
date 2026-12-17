import pytest

from security import hash_password, verify_password


def test_correct_password():
    hashed = hash_password("geheim123")
    assert verify_password("geheim123", hashed) is True


def test_wrong_password():
    hashed = hash_password("geheim123")
    assert verify_password("falsch", hashed) is False


def test_password_over_72_bytes():
    with pytest.raises(ValueError):
        hash_password("a" * 73)


def test_umlauts_count_double():

    with pytest.raises(ValueError):
        hash_password("ä" * 37)


def test_broken_hash():
    assert verify_password("geheim123", "kein-echter-hash") is False