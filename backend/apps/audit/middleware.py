class AuditMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # We can capture user info here for signals or manual logging
        response = self.get_response(request)
        return response
