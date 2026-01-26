from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_nested import routers

from .views import SurveyViewSet, QuestionViewSet, PublicSurveyView, SubmitResponseView
from .auth_views import login_view, logout_view, me_view

router = DefaultRouter()
router.register(r'surveys', SurveyViewSet, basename='survey')

surveys_router = routers.NestedDefaultRouter(router, r'surveys', lookup='survey')
surveys_router.register(r'questions', QuestionViewSet, basename='survey-questions')

urlpatterns = [
    path('auth/login/', login_view, name='auth-login'),
    path('auth/logout/', logout_view, name='auth-logout'),
    path('auth/me/', me_view, name='auth-me'),
    path('', include(router.urls)),
    path('', include(surveys_router.urls)),
    path('public/surveys/<uuid:pk>/', PublicSurveyView.as_view(), name='public-survey'),
    path('public/surveys/<uuid:pk>/submit/', SubmitResponseView.as_view(), name='submit-response'),
]
