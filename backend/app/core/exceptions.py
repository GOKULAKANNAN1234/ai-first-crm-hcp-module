"""Application-specific exception types."""


class CRMException(Exception):
    """Base exception for CRM application errors."""


class HCPNotFoundException(CRMException):
    """Raised when an HCP cannot be found."""


class InteractionNotFoundException(CRMException):
    """Raised when an interaction cannot be found."""


class AgentProcessingError(CRMException):
    """Raised when agent processing cannot complete."""


class AuthenticationError(CRMException):
    """Raised when authentication fails."""
