from django.contrib import admin
from .models import Task


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "priority",
        "completed",
        "due_date",
        "updated_at",
    )
    list_filter = ("priority", "completed", "due_date")
    search_fields = ("title", "description")
    readonly_fields = ("updated_at",)
