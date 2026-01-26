import json
from io import BytesIO
from django.test import TestCase
from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase
from rest_framework import status

from .models import Survey, Question, Choice


class AuthViewsTestCase(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123'
        )

    def test_login_success(self):
        response = self.client.post('/api/auth/login/', {
            'username': 'testuser',
            'password': 'testpass123'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['username'], 'testuser')
        self.assertEqual(response.data['email'], 'test@example.com')
        self.assertIn('id', response.data)

    def test_login_invalid_credentials(self):
        response = self.client.post('/api/auth/login/', {
            'username': 'testuser',
            'password': 'wrongpassword'
        })
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn('error', response.data)

    def test_login_missing_fields(self):
        response = self.client.post('/api/auth/login/', {
            'username': 'testuser'
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('error', response.data)

    def test_login_empty_request(self):
        response = self.client.post('/api/auth/login/', {})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_logout_success(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.post('/api/auth/logout/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'logged out')

    def test_logout_unauthenticated(self):
        response = self.client.post('/api/auth/logout/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_me_authenticated(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/auth/me/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['username'], 'testuser')
        self.assertEqual(response.data['email'], 'test@example.com')

    def test_me_unauthenticated(self):
        response = self.client.get('/api/auth/me/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_login_creates_session(self):
        response = self.client.post('/api/auth/login/', {
            'username': 'testuser',
            'password': 'testpass123'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Verify session works by calling /me/
        me_response = self.client.get('/api/auth/me/')
        self.assertEqual(me_response.status_code, status.HTTP_200_OK)
        self.assertEqual(me_response.data['username'], 'testuser')

    def test_logout_clears_session(self):
        # Login first
        self.client.post('/api/auth/login/', {
            'username': 'testuser',
            'password': 'testpass123'
        })

        # Logout
        self.client.post('/api/auth/logout/')

        # Verify session is cleared
        me_response = self.client.get('/api/auth/me/')
        self.assertEqual(me_response.status_code, status.HTTP_403_FORBIDDEN)


class SurveyImportTestCase(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123'
        )
        self.client.force_authenticate(user=self.user)

    def test_import_json_basic(self):
        data = {
            "title": "Test Survey",
            "description": "A test survey",
            "questions": [
                {"text": "What is your name?", "type": "short_text", "required": True},
                {"text": "Rate us", "type": "rating", "required": False}
            ]
        }
        json_file = SimpleUploadedFile(
            "test.json",
            json.dumps(data).encode('utf-8'),
            content_type='application/json'
        )

        response = self.client.post('/api/surveys/import_survey/', {'file': json_file}, format='multipart')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['title'], 'Test Survey')
        self.assertEqual(response.data['question_count'], 2)

        survey = Survey.objects.get(id=response.data['id'])
        self.assertEqual(survey.title, 'Test Survey')
        self.assertEqual(survey.questions.count(), 2)

    def test_import_json_with_choices(self):
        data = {
            "title": "Choice Survey",
            "questions": [
                {
                    "text": "Pick a color",
                    "type": "single_choice",
                    "choices": ["Red", "Green", "Blue"]
                }
            ]
        }
        json_file = SimpleUploadedFile(
            "choices.json",
            json.dumps(data).encode('utf-8'),
            content_type='application/json'
        )

        response = self.client.post('/api/surveys/import_survey/', {'file': json_file}, format='multipart')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        survey = Survey.objects.get(id=response.data['id'])
        question = survey.questions.first()
        self.assertEqual(question.question_type, 'single_choice')
        self.assertEqual(question.choices.count(), 3)
        choice_texts = list(question.choices.values_list('text', flat=True))
        self.assertIn('Red', choice_texts)
        self.assertIn('Green', choice_texts)
        self.assertIn('Blue', choice_texts)

    def test_import_csv_basic(self):
        csv_content = '''question,type,required,choices
"What is your name?",short_text,true,
"How old are you?",number,false,'''

        csv_file = SimpleUploadedFile(
            "test.csv",
            csv_content.encode('utf-8'),
            content_type='text/csv'
        )

        response = self.client.post('/api/surveys/import_survey/', {'file': csv_file}, format='multipart')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['question_count'], 2)

        survey = Survey.objects.get(id=response.data['id'])
        questions = list(survey.questions.all())
        self.assertEqual(len(questions), 2)
        self.assertEqual(questions[0].text, 'What is your name?')
        self.assertEqual(questions[0].question_type, 'short_text')
        self.assertTrue(questions[0].is_required)

    def test_import_csv_with_choices(self):
        csv_content = '''question,type,required,choices
"Pick a color",single_choice,true,"Red|Green|Blue"'''

        csv_file = SimpleUploadedFile(
            "choices.csv",
            csv_content.encode('utf-8'),
            content_type='text/csv'
        )

        response = self.client.post('/api/surveys/import_survey/', {'file': csv_file}, format='multipart')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        survey = Survey.objects.get(id=response.data['id'])
        question = survey.questions.first()
        self.assertEqual(question.choices.count(), 3)

    def test_import_no_file(self):
        response = self.client.post('/api/surveys/import_survey/', {}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('error', response.data)

    def test_import_unsupported_format(self):
        txt_file = SimpleUploadedFile(
            "test.txt",
            b"some content",
            content_type='text/plain'
        )

        response = self.client.post('/api/surveys/import_survey/', {'file': txt_file}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Unsupported', response.data['error'])

    def test_import_invalid_json(self):
        json_file = SimpleUploadedFile(
            "invalid.json",
            b"not valid json",
            content_type='application/json'
        )

        response = self.client.post('/api/surveys/import_survey/', {'file': json_file}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_import_unauthenticated(self):
        self.client.force_authenticate(user=None)

        json_file = SimpleUploadedFile(
            "test.json",
            b'{"title": "Test"}',
            content_type='application/json'
        )

        response = self.client.post('/api/surveys/import_survey/', {'file': json_file}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
