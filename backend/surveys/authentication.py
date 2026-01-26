from rest_framework.authentication import SessionAuthentication


class CsrfExemptSessionAuthentication(SessionAuthentication):
    """Session authentication without CSRF enforcement for SPA development."""

    def enforce_csrf(self, request):
        # Skip CSRF check for API requests
        return None
