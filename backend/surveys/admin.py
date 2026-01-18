from django.contrib import admin
from .models import Survey, Question, Choice, Response, Answer


class QuestionInline(admin.TabularInline):
    model = Question
    extra = 0


class ChoiceInline(admin.TabularInline):
    model = Choice
    extra = 0


@admin.register(Survey)
class SurveyAdmin(admin.ModelAdmin):
    list_display = ['title', 'owner', 'is_published', 'created_at', 'response_count']
    list_filter = ['is_published', 'created_at']
    search_fields = ['title', 'description']
    inlines = [QuestionInline]

    def response_count(self, obj):
        return obj.responses.count()
    response_count.short_description = 'Responses'


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ['text', 'survey', 'question_type', 'is_required', 'order']
    list_filter = ['question_type', 'is_required']
    search_fields = ['text']
    inlines = [ChoiceInline]


@admin.register(Response)
class ResponseAdmin(admin.ModelAdmin):
    list_display = ['id', 'survey', 'submitted_at']
    list_filter = ['submitted_at', 'survey']


@admin.register(Answer)
class AnswerAdmin(admin.ModelAdmin):
    list_display = ['id', 'response', 'question', 'text_value']
    list_filter = ['question__question_type']
