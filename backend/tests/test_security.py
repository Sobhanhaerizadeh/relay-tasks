import pytest

from security import hash_password, verify_password


def test_richtiges_passwort():
    hashed = hash_password("geheim123")
    assert verify_password("geheim123", hashed) is True


def test_falsches_passwort():
    hashed = hash_password("geheim123")
    assert verify_password("falsch", hashed) is False


def test_passwort_ueber_72_bytes():
    with pytest.raises(ValueError):
        hash_password("a" * 73)


def test_umlaute_zaehlen_doppelt():

    with pytest.raises(ValueError):
        hash_password("ä" * 37)


def test_kaputter_hash():
    assert verify_password("geheim123", "kein-echter-hash") is False