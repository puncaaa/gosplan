from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        # Add custom claims
        token['name'] = f"{user.first_name} {user.last_name}"
        token['role'] = user.role
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        # Add extra data to response
        data['user_data'] = {
            'name': f"{self.user.first_name} {self.user.last_name}",
            'role': self.user.role,
            'email': self.user.email
        }
        return data
