"""Тип регистрационного номера банка."""

from typing import Annotated

from pydantic import Field

_RegistrationNumber = Annotated[str, Field(pattern=r"^[0-9]+$")]
