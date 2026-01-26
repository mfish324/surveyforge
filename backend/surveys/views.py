import csv
import json
import io
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.db.models import Count
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response as DRFResponse
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser

from .models import Survey, Question, Choice, Response, Answer
from .serializers import (
    SurveyListSerializer,
    SurveyDetailSerializer,
    QuestionSerializer,
    ResponseSerializer,
    PublicSurveySerializer,
    SubmitResponseSerializer,
)


class SurveyViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Survey.objects.filter(owner=self.request.user)

    def get_serializer_class(self):
        if self.action == 'list':
            return SurveyListSerializer
        return SurveyDetailSerializer

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=['post'])
    def publish(self, request, pk=None):
        survey = self.get_object()
        survey.is_published = True
        survey.save()
        return DRFResponse({'status': 'published', 'id': str(survey.id)})

    @action(detail=True, methods=['post'])
    def unpublish(self, request, pk=None):
        survey = self.get_object()
        survey.is_published = False
        survey.save()
        return DRFResponse({'status': 'unpublished'})

    @action(detail=True, methods=['get'])
    def responses(self, request, pk=None):
        survey = self.get_object()
        responses = survey.responses.all()
        serializer = ResponseSerializer(responses, many=True)
        return DRFResponse(serializer.data)

    @action(detail=True, methods=['get'])
    def analytics(self, request, pk=None):
        survey = self.get_object()
        analytics = {
            'total_responses': survey.responses.count(),
            'questions': []
        }

        for question in survey.questions.all():
            question_analytics = {
                'id': str(question.id),
                'text': question.text,
                'type': question.question_type,
            }

            if question.question_type in ['single_choice', 'multiple_choice']:
                choice_counts = {}
                for choice in question.choices.all():
                    count = Answer.objects.filter(
                        question=question,
                        choice_values__contains=[str(choice.id)]
                    ).count()
                    choice_counts[choice.text] = count
                question_analytics['choice_counts'] = choice_counts

            elif question.question_type == 'rating':
                ratings = Answer.objects.filter(question=question).exclude(text_value='')
                values = [int(a.text_value) for a in ratings if a.text_value.isdigit()]
                question_analytics['average'] = sum(values) / len(values) if values else 0
                question_analytics['count'] = len(values)

            elif question.question_type == 'yes_no':
                yes_count = Answer.objects.filter(question=question, text_value__iexact='yes').count()
                no_count = Answer.objects.filter(question=question, text_value__iexact='no').count()
                question_analytics['yes_count'] = yes_count
                question_analytics['no_count'] = no_count

            analytics['questions'].append(question_analytics)

        return DRFResponse(analytics)

    @action(detail=True, methods=['get'])
    def export(self, request, pk=None):
        survey = self.get_object()
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="{survey.title}_responses.csv"'

        writer = csv.writer(response)

        headers = ['Response ID', 'Submitted At']
        questions = list(survey.questions.all())
        for question in questions:
            headers.append(question.text)
        writer.writerow(headers)

        for resp in survey.responses.all():
            row = [str(resp.id), resp.submitted_at.isoformat()]
            answers_map = {str(a.question_id): a for a in resp.answers.all()}

            for question in questions:
                answer = answers_map.get(str(question.id))
                if answer:
                    if question.question_type in ['single_choice', 'multiple_choice']:
                        choice_texts = []
                        for choice_id in answer.choice_values:
                            choice = question.choices.filter(id=choice_id).first()
                            if choice:
                                choice_texts.append(choice.text)
                        row.append(', '.join(choice_texts))
                    else:
                        row.append(answer.text_value)
                else:
                    row.append('')
            writer.writerow(row)

        return response

    @action(detail=False, methods=['post'], parser_classes=[MultiPartParser, FormParser])
    def import_survey(self, request):
        """Import a survey from CSV or JSON file."""
        if 'file' not in request.FILES:
            return DRFResponse(
                {'error': 'No file provided'},
                status=status.HTTP_400_BAD_REQUEST
            )

        uploaded_file = request.FILES['file']
        filename = uploaded_file.name.lower()

        try:
            if filename.endswith('.json'):
                return self._import_json(request, uploaded_file)
            elif filename.endswith('.csv'):
                return self._import_csv(request, uploaded_file)
            else:
                return DRFResponse(
                    {'error': 'Unsupported file format. Use .csv or .json'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        except Exception as e:
            return DRFResponse(
                {'error': f'Import failed: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )

    def _import_json(self, request, uploaded_file):
        """Import survey from JSON format."""
        content = uploaded_file.read().decode('utf-8')
        data = json.loads(content)

        title = data.get('title', 'Imported Survey')
        description = data.get('description', '')

        survey = Survey.objects.create(
            owner=request.user,
            title=title,
            description=description
        )

        questions_data = data.get('questions', [])
        for order, q_data in enumerate(questions_data):
            question_type = q_data.get('type', 'short_text')
            valid_types = [t[0] for t in Question.QUESTION_TYPES]
            if question_type not in valid_types:
                question_type = 'short_text'

            question = Question.objects.create(
                survey=survey,
                text=q_data.get('text', q_data.get('question', '')),
                question_type=question_type,
                is_required=q_data.get('required', False),
                order=order,
                settings=q_data.get('settings', {})
            )

            choices = q_data.get('choices', [])
            for choice_order, choice_text in enumerate(choices):
                Choice.objects.create(
                    question=question,
                    text=choice_text,
                    order=choice_order
                )

        return DRFResponse({
            'status': 'imported',
            'id': str(survey.id),
            'title': survey.title,
            'question_count': len(questions_data)
        }, status=status.HTTP_201_CREATED)

    def _import_csv(self, request, uploaded_file):
        """Import survey from CSV format.

        Expected CSV format:
        question,type,required,choices
        "What is your name?",short_text,true,
        "Pick a color",single_choice,false,"Red|Green|Blue"
        """
        content = uploaded_file.read().decode('utf-8')
        reader = csv.DictReader(io.StringIO(content))

        # Get survey title from filename or use default
        filename = uploaded_file.name
        title = filename.rsplit('.', 1)[0] if '.' in filename else filename
        title = request.data.get('title', title)

        survey = Survey.objects.create(
            owner=request.user,
            title=title,
            description=request.data.get('description', '')
        )

        question_count = 0
        for order, row in enumerate(reader):
            question_text = row.get('question', row.get('text', '')).strip()
            if not question_text:
                continue

            question_type = row.get('type', 'short_text').strip().lower()
            valid_types = [t[0] for t in Question.QUESTION_TYPES]
            if question_type not in valid_types:
                question_type = 'short_text'

            required_str = row.get('required', 'false').strip().lower()
            is_required = required_str in ('true', '1', 'yes')

            question = Question.objects.create(
                survey=survey,
                text=question_text,
                question_type=question_type,
                is_required=is_required,
                order=order
            )

            choices_str = row.get('choices', '').strip()
            if choices_str and question_type in ('single_choice', 'multiple_choice'):
                choices = [c.strip() for c in choices_str.split('|') if c.strip()]
                for choice_order, choice_text in enumerate(choices):
                    Choice.objects.create(
                        question=question,
                        text=choice_text,
                        order=choice_order
                    )

            question_count += 1

        return DRFResponse({
            'status': 'imported',
            'id': str(survey.id),
            'title': survey.title,
            'question_count': question_count
        }, status=status.HTTP_201_CREATED)


class QuestionViewSet(viewsets.ModelViewSet):
    serializer_class = QuestionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Question.objects.filter(survey__owner=self.request.user, survey_id=self.kwargs['survey_pk'])

    def perform_create(self, serializer):
        survey = get_object_or_404(Survey, pk=self.kwargs['survey_pk'], owner=self.request.user)
        max_order = survey.questions.aggregate(max_order=Count('id'))['max_order'] or 0
        serializer.save(survey=survey, order=max_order)


class PublicSurveyView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk):
        survey = get_object_or_404(Survey, pk=pk, is_published=True)
        serializer = PublicSurveySerializer(survey)
        return DRFResponse(serializer.data)


class SubmitResponseView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, pk):
        survey = get_object_or_404(Survey, pk=pk, is_published=True)
        serializer = SubmitResponseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0].strip()
        else:
            ip = request.META.get('REMOTE_ADDR')

        response = Response.objects.create(
            survey=survey,
            ip_address=ip,
            user_agent=request.META.get('HTTP_USER_AGENT', '')[:500]
        )

        for answer_data in serializer.validated_data['answers']:
            question = get_object_or_404(Question, pk=answer_data['question'], survey=survey)
            Answer.objects.create(
                response=response,
                question=question,
                text_value=answer_data.get('text_value', ''),
                choice_values=[str(c) for c in answer_data.get('choice_values', [])]
            )

        return DRFResponse({'status': 'submitted', 'response_id': str(response.id)}, status=status.HTTP_201_CREATED)
