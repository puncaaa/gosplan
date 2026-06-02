from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from django.shortcuts import get_object_or_404
from .models import NotificationMatrix

class NotificationMatrixListAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Ensure all combinations exist
        existing_pairs = set(NotificationMatrix.objects.values_list('event', 'role'))
        
        for event, _ in NotificationMatrix.EventType.choices:
            for role, _ in NotificationMatrix.Role.choices:
                if (event, role) not in existing_pairs:
                    NotificationMatrix.objects.create(event=event, role=role)
                    
        matrices = NotificationMatrix.objects.all().order_by('event', 'role')
        data = []
        for m in matrices:
            data.append({
                'id': m.id,
                'event': m.event,
                'event_display': m.get_event_display(),
                'role': m.role,
                'role_display': m.get_role_display(),
                'in_app': m.in_app,
                'email': m.email,
                'telegram': m.telegram
            })
        return Response(data)

class NotificationMatrixUpdateAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        matrix = get_object_or_404(NotificationMatrix, pk=pk)
        
        if 'in_app' in request.data:
            matrix.in_app = request.data['in_app']
        if 'email' in request.data:
            matrix.email = request.data['email']
        if 'telegram' in request.data:
            matrix.telegram = request.data['telegram']
            
        matrix.save()
        return Response({'status': 'success'})
