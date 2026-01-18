from rest_framework import serializers
from .models import Survey, Question, Choice, Response, Answer


class ChoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Choice
        fields = ['id', 'text', 'order']


class QuestionSerializer(serializers.ModelSerializer):
    choices = ChoiceSerializer(many=True, required=False)

    class Meta:
        model = Question
        fields = ['id', 'text', 'question_type', 'is_required', 'order', 'settings', 'choices']

    def create(self, validated_data):
        choices_data = validated_data.pop('choices', [])
        question = Question.objects.create(**validated_data)
        for choice_data in choices_data:
            Choice.objects.create(question=question, **choice_data)
        return question

    def update(self, instance, validated_data):
        choices_data = validated_data.pop('choices', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if choices_data is not None:
            instance.choices.all().delete()
            for choice_data in choices_data:
                Choice.objects.create(question=instance, **choice_data)

        return instance


class SurveyListSerializer(serializers.ModelSerializer):
    response_count = serializers.SerializerMethodField()

    class Meta:
        model = Survey
        fields = ['id', 'title', 'description', 'is_published', 'created_at', 'updated_at', 'response_count']

    def get_response_count(self, obj):
        return obj.responses.count()


class SurveyDetailSerializer(serializers.ModelSerializer):
    questions = QuestionSerializer(many=True, required=False)
    response_count = serializers.SerializerMethodField()

    class Meta:
        model = Survey
        fields = ['id', 'title', 'description', 'is_published', 'created_at', 'updated_at', 'questions', 'response_count']

    def get_response_count(self, obj):
        return obj.responses.count()

    def create(self, validated_data):
        questions_data = validated_data.pop('questions', [])
        survey = Survey.objects.create(**validated_data)
        for question_data in questions_data:
            choices_data = question_data.pop('choices', [])
            question = Question.objects.create(survey=survey, **question_data)
            for choice_data in choices_data:
                Choice.objects.create(question=question, **choice_data)
        return survey

    def update(self, instance, validated_data):
        questions_data = validated_data.pop('questions', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if questions_data is not None:
            existing_ids = set()
            for question_data in questions_data:
                question_id = question_data.get('id')
                choices_data = question_data.pop('choices', [])

                if question_id:
                    try:
                        question = instance.questions.get(id=question_id)
                        for attr, value in question_data.items():
                            if attr != 'id':
                                setattr(question, attr, value)
                        question.save()
                    except Question.DoesNotExist:
                        question = Question.objects.create(survey=instance, **question_data)
                else:
                    question = Question.objects.create(survey=instance, **question_data)

                existing_ids.add(question.id)

                question.choices.all().delete()
                for choice_data in choices_data:
                    choice_data.pop('id', None)
                    Choice.objects.create(question=question, **choice_data)

            instance.questions.exclude(id__in=existing_ids).delete()

        return instance


class AnswerSerializer(serializers.ModelSerializer):
    question_text = serializers.CharField(source='question.text', read_only=True)
    question_type = serializers.CharField(source='question.question_type', read_only=True)

    class Meta:
        model = Answer
        fields = ['id', 'question', 'question_text', 'question_type', 'text_value', 'choice_values']


class ResponseSerializer(serializers.ModelSerializer):
    answers = AnswerSerializer(many=True, read_only=True)

    class Meta:
        model = Response
        fields = ['id', 'submitted_at', 'answers']


class PublicSurveySerializer(serializers.ModelSerializer):
    questions = QuestionSerializer(many=True, read_only=True)

    class Meta:
        model = Survey
        fields = ['id', 'title', 'description', 'questions']


class SubmitAnswerSerializer(serializers.Serializer):
    question = serializers.UUIDField()
    text_value = serializers.CharField(required=False, allow_blank=True, default='')
    choice_values = serializers.ListField(child=serializers.UUIDField(), required=False, default=list)


class SubmitResponseSerializer(serializers.Serializer):
    answers = SubmitAnswerSerializer(many=True)
