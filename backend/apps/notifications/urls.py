from django.urls import path
from .views import NotificationMatrixListAPIView, NotificationMatrixUpdateAPIView

urlpatterns = [
    path('matrix/', NotificationMatrixListAPIView.as_view(), name='notification_matrix_list'),
    path('matrix/<int:pk>/', NotificationMatrixUpdateAPIView.as_view(), name='notification_matrix_update'),
]
