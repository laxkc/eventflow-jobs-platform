from services.auth.app.services.password import hash_password, verify_password


def test_password_hash_and_verify() -> None:
    h = hash_password("hunter2!!")
    assert h != "hunter2!!"
    assert verify_password("hunter2!!", h)
    assert not verify_password("wrong", h)
