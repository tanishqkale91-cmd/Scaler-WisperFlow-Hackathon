from __future__ import annotations

from abc import ABC, abstractmethod

from ..schemas import ExtractionPayload, RecentMessage


class ProviderError(Exception):
    def __init__(self, error_code: str):
        self.error_code = error_code
        super().__init__(error_code)


class AIProvider(ABC):
    mode: str
    simulated: bool

    @abstractmethod
    def translate(self, text: str, source_language_code: str, target_language_code: str) -> str:
        raise NotImplementedError

    @abstractmethod
    def extract(self, text: str, recent_messages: list[RecentMessage], session_unit: str) -> ExtractionPayload:
        raise NotImplementedError
