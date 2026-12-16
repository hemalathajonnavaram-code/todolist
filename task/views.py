import json
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.csrf import csrf_exempt

from .models import Task


def task_board(request):
    return render(request, "task/todo_list.html")


def task_to_dict(task):
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "due_date": task.due_date,
        "updated_at": task.updated_at,
        "priority": task.priority,
        "completed": task.completed,
    }


@csrf_exempt
def task_list(request):
    if request.method == "GET":
        tasks = Task.objects.all()
        return JsonResponse([task_to_dict(task) for task in tasks], safe=False)

    if request.method == "POST":
        try:
            data = json.loads(request.body or "{}")
        except json.JSONDecodeError:
            return JsonResponse({"error": "Invalid JSON"}, status=400)

        title = data.get("title")
        if not title:
            return JsonResponse({"error": "title is required"}, status=400)

        task = Task.objects.create(
            title=title,
            description=data.get("description", ""),
            completed=data.get("completed", False),
            due_date=data.get("due_date") or None,
            priority=data.get("priority", "medium"),
        )
        return JsonResponse(task_to_dict(task), status=201)

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def task_detail(request, task_id):
    try:
        task = Task.objects.get(id=task_id)
    except Task.DoesNotExist:
        return JsonResponse({"error": "Task not found"}, status=404)

    if request.method == "GET":
        return JsonResponse(task_to_dict(task))

    if request.method == "PUT":
        try:
            data = json.loads(request.body)
        except json.JSONDecodeError:
            return JsonResponse({"error": "Invalid JSON"}, status=400)

        if "title" in data:
            task.title = data["title"]
        if "description" in data:
            task.description = data["description"]
        if "completed" in data:
            task.completed = data["completed"]
        if "due_date" in data:
            task.due_date = data["due_date"] or None
        if "priority" in data:
            task.priority = data["priority"]

        task.save()
        return JsonResponse(task_to_dict(task))

    if request.method == "DELETE":
        task.delete()
        return JsonResponse({"message": "Task deleted"})

    return JsonResponse({"error": "Method not allowed"}, status=405)
