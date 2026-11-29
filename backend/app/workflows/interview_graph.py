from time import perf_counter
from uuid import UUID, uuid4

from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import interrupt

from app.core.config import get_settings
from app.services.llm import UsageContext, complete_json
from app.workflows.prompts import build_prompt
from app.workflows.state import DecisionOutput, InterviewerTurn, InterviewState, Plan

PROMPT_VERSION = "plan-decide-v1"

QUESTION_BANK: dict[str, dict[str, list[str]]] = {
    "en": {
        "technical": [
            "Tell me about a project you are proud of.",
            "How do you investigate a difficult technical problem?",
            "Describe a time you had to adapt to a change.",
            "Which technical trade-off did you make recently, and why?",
            "How do you make sure your work is reliable?",
            "What have you learned from a mistake in a project?",
            "How do you keep your skills up to date?",
            "Describe a design decision you would make differently today.",
        ],
        "hr": [
            "Tell me about yourself in a few sentences.",
            "Why are you interested in this role?",
            "What motivates you day to day?",
            "How do you handle feedback you disagree with?",
            "What are you looking for in your next team?",
            "Where do you want to grow in the next two years?",
            "How do you organise your work when priorities change?",
            "What would make you leave a job?",
        ],
        "behavioral": [
            "Describe a time you handled a conflict in a team.",
            "Tell me about a deadline you nearly missed.",
            "Give an example of a decision you took with little information.",
            "Describe a moment when you had to convince someone.",
            "Tell me about a project that failed and what you learned.",
            "Describe a time you helped a colleague under pressure.",
            "Give an example of a goal you set and reached.",
            "Describe a situation where you had to say no.",
        ],
    },
    "fr": {
        "technical": [
            "Parlez-moi d'un projet dont vous êtes fier ou fière.",
            "Comment enquêtez-vous sur un problème technique difficile ?",
            "Décrivez une situation où vous avez dû vous adapter à un changement.",
            "Quel compromis technique avez-vous fait récemment, et pourquoi ?",
            "Comment vous assurez-vous que votre travail est fiable ?",
            "Qu'avez-vous appris d'une erreur dans un projet ?",
            "Comment maintenez-vous vos compétences à jour ?",
            "Quelle décision de conception prendriez-vous autrement aujourd'hui ?",
        ],
        "hr": [
            "Présentez-vous en quelques phrases.",
            "Pourquoi ce poste vous intéresse-t-il ?",
            "Qu'est-ce qui vous motive au quotidien ?",
            "Comment réagissez-vous à un retour avec lequel vous n'êtes pas d'accord ?",
            "Que recherchez-vous dans votre prochaine équipe ?",
            "Comment souhaitez-vous évoluer dans les deux prochaines années ?",
            "Comment organisez-vous votre travail quand les priorités changent ?",
            "Qu'est-ce qui vous ferait quitter un poste ?",
        ],
        "behavioral": [
            "Décrivez une situation où vous avez géré un conflit dans une équipe.",
            "Parlez-moi d'une échéance que vous avez failli manquer.",
            "Donnez un exemple de décision prise avec peu d'informations.",
            "Décrivez un moment où vous avez dû convaincre quelqu'un.",
            "Parlez-moi d'un projet qui a échoué et de ce que vous en avez appris.",
            "Décrivez une fois où vous avez aidé un collègue sous pression.",
            "Donnez un exemple d'objectif fixé et atteint.",
            "Décrivez une situation où vous avez dû refuser.",
        ],
    },
    "es": {
        "technical": [
            "Hábleme de un proyecto del que esté orgulloso.",
            "Cómo investiga un problema técnico difícil?",
            "Describa una situación en la que tuvo que adaptarse a un cambio.",
            "Qué compromiso técnico tomó recientemente y por qué?",
            "Cómo asegura que su trabajo es fiable?",
            "Qué aprendió de un error en un proyecto?",
            "Cómo mantiene sus conocimientos actualizados?",
            "Qué decisión de diseño tomaría de otra forma hoy?",
        ],
        "hr": [
            "Preséntese en pocas frases.",
            "Por qué le interesa este puesto?",
            "Qué le motiva cada día?",
            "Cómo reacciona a una crítica con la que no está de acuerdo?",
            "Qué busca en su próximo equipo?",
            "Cómo quiere evolucionar en los próximos dos años?",
            "Cómo organiza su trabajo cuando cambian las prioridades?",
            "Qué le haría dejar un empleo?",
        ],
        "behavioral": [
            "Describa una situación en la que gestionó un conflicto en equipo.",
            "Hábleme de un plazo que casi no cumplió.",
            "Dé un ejemplo de decisión tomada con poca información.",
            "Describa un momento en el que tuvo que convencer a alguien.",
            "Hábleme de un proyecto que fracasó y de lo que aprendió.",
            "Describa una vez en la que ayudó a un compañero bajo presión.",
            "Dé un ejemplo de un objetivo fijado y alcanzado.",
            "Describa una situación en la que tuvo que decir no.",
        ],
    },
    "ar": {
        "technical": [
            "حدثني عن مشروع تفتخر به.",
            "كيف تحقق في مشكلة تقنية صعبة؟",
            "صف موقفاً اضطررت فيه للتكيف مع تغيير.",
            "ما المقايضة التقنية التي اتخذتها مؤخراً، ولماذا؟",
            "كيف تتأكد من موثوقية عملك؟",
            "ماذا تعلمت من خطأ في مشروع؟",
            "كيف تحافظ على تحديث مهاراتك؟",
            "أي قرار تصميم ستتخذه بشكل مختلف اليوم؟",
        ],
        "hr": [
            "قدم نفسك في بضع جمل.",
            "لماذا يهمك هذا المنصب؟",
            "ما الذي يحفزك يومياً؟",
            "كيف تتعامل مع ملاحظة لا تتفق معها؟",
            "ما الذي تبحث عنه في فريقك القادم؟",
            "كيف تريد أن تتطور خلال السنتين القادمتين؟",
            "كيف تنظم عملك عندما تتغير الأولويات؟",
            "ما الذي قد يجعلك تترك وظيفة؟",
        ],
        "behavioral": [
            "صف موقفاً تعاملت فيه مع خلاف داخل فريق.",
            "حدثني عن موعد كدت أن تفوته.",
            "أعط مثالاً على قرار اتخذته بمعلومات قليلة.",
            "صف لحظة اضطررت فيها لإقناع شخص آخر.",
            "حدثني عن مشروع فشل وماذا تعلمت منه.",
            "صف مرة ساعدت فيها زميلاً تحت الضغط.",
            "أعط مثالاً على هدف حددته وحققته.",
            "صف موقفاً اضطررت فيه للرفض.",
        ],
    },
}

CLOSING = {
    "en": "That concludes the practice interview. Thank you.",
    "fr": "L'entretien d'entraînement est terminé. Merci.",
}


def usage_context(state: InterviewState, task: str) -> UsageContext:
    try:
        session_id = UUID(state.get("interview_id", ""))
    except ValueError:
        session_id = None
    try:
        user_id = UUID(state.get("user_id", ""))
    except ValueError:
        user_id = None
    return UsageContext(
        task=task,
        prompt_version=PROMPT_VERSION,
        user_id=user_id,
        session_id=session_id,
        language=state.get("language"),
    )


def usage_record(usage, started: float) -> dict:
    record = usage.model_dump()
    record.update(latency_ms=round((perf_counter() - started) * 1000), model=get_settings().llm_model_fast)
    return record


async def plan_questions(state: InterviewState) -> Plan:
    started = perf_counter()
    variables = {
        "max_questions": state["max_questions"],
        "interview_type": state["interview_type"],
        "difficulty": state["difficulty"],
        "language": state["language"],
        "candidate_summary": state.get("candidate_profile_snapshot") or "No profile provided.",
        "job_summary": state.get("job_description_snapshot") or "No job description provided.",
        "already_asked": state.get("already_asked") or "none",
    }
    plan, usage = await complete_json(
        build_prompt("plan_system", **variables),
        build_prompt("plan_user", **variables),
        Plan,
        1800,
        usage_context(state, "plan"),
    )
    unique: list = []
    topics: set[str] = set()
    for question in plan.questions:
        key = question.topic.strip().lower()
        if key in topics:
            continue
        topics.add(key)
        unique.append(question.model_dump())
    if len(unique) < state["max_questions"]:
        bank = QUESTION_BANK[state["language"]]
        for text in bank.get(state["interview_type"], bank["technical"]):
            if len(unique) >= state["max_questions"]:
                break
            unique.append(
                {
                    "id": f"fallback-{len(unique) + 1}",
                    "topic": text[:60],
                    "prompt": text,
                    "type": state["interview_type"],
                    "expected_concepts": [],
                }
            )
    state.setdefault("usage", []).append(usage_record(usage, started))
    return Plan(questions=unique[: state["max_questions"]])


def build_graph(checkpointer: BaseCheckpointSaver):
    """Build the interview graph. Nodes must not be async: the PostgreSQL saver
    writes checkpoints synchronously, so an async node inside the async loop deadlocks."""

    async def plan_interview(state: InterviewState) -> dict:
        plan = await plan_questions(state)
        return {
            "interview_plan": [question.model_dump() for question in plan.questions],
            "usage": state.get("usage", []),
        }

    def prepare_turn(state: InterviewState) -> dict:
        planned = state["interview_plan"][state["question_index"]]
        turn = InterviewerTurn(
            turn_id=str(uuid4()),
            question_id=str(uuid4()),
            kind="opening" if state["question_index"] == 0 else "question",
            text=planned["prompt"],
            language=state["language"],
        )
        return {
            "current_question_id": turn.question_id,
            "current_question": turn.text,
            "current_expected_concepts": planned.get("expected_concepts") or [],
            "current_turn": turn.model_dump(),
            "follow_up_count": 0,
            "status": "active",
            "route": "wait",
        }

    def prepare_follow_up(state: InterviewState) -> dict:
        turn = InterviewerTurn(
            turn_id=str(uuid4()),
            question_id=str(uuid4()),
            kind="follow_up",
            text=state["pending_follow_up"],
            language=state["language"],
        )
        return {
            "current_question_id": turn.question_id,
            "current_turn": turn.model_dump(),
            "follow_up_count": state["follow_up_count"] + 1,
            "route": "wait",
        }

    def wait_for_answer(state: InterviewState) -> dict:
        submission = interrupt(
            {
                "kind": "candidate_answer_required",
                "question_id": state["current_question_id"],
                "question": state["current_turn"]["text"],
            }
        )
        return {
            "candidate_answer": submission["transcript_confirmed"],
            "answer_event_id": submission.get("event_id", ""),
        }

    async def decide(state: InterviewState) -> dict:
        remaining = len(state["interview_plan"]) - state["question_index"] - 1
        started = perf_counter()
        variables = {
            "language": state["language"],
            "current_question": state["current_turn"]["text"],
            "follow_up_count": state["follow_up_count"],
            "max_follow_ups": state["max_follow_ups"],
            "remaining": remaining,
            "expected_concepts": ", ".join(state.get("current_expected_concepts") or []) or "n/a",
            "progress_summary": state.get("progress_summary") or "No previous answers.",
            "candidate_answer": state["candidate_answer"],
        }
        decision, usage = await complete_json(
            build_prompt("decide_system", **variables),
            build_prompt("decide_user", **variables),
            DecisionOutput,
            150,
            usage_context(state, "decide"),
        )
        history = state.get("usage", []) + [usage_record(usage, started)]

        if remaining == 0:
            action = "end"
        elif state["follow_up_count"] >= state["max_follow_ups"]:
            action = "next_question"
        elif (
            decision.action == "follow_up"
            and decision.text.strip()
            and len(decision.text.split()) <= 24
            and decision.text.count("?") == 1
        ):
            action = "follow_up"
        else:
            action = "next_question"

        progress = decision.note.strip() or state.get("progress_summary", "")
        if action == "follow_up":
            return {
                "pending_follow_up": decision.text.strip(),
                "progress_summary": progress,
                "route": action,
                "usage": history,
            }
        if action == "next_question":
            return {
                "question_index": state["question_index"] + 1,
                "progress_summary": progress,
                "route": action,
                "usage": history,
            }

        closing = InterviewerTurn(
            turn_id=str(uuid4()),
            question_id=str(uuid4()),
            kind="closing",
            text=CLOSING[state["language"]],
            language=state["language"],
        )
        return {
            "current_turn": closing.model_dump(),
            "status": "complete",
            "route": "finish",
            "usage": history,
        }

    builder = StateGraph(InterviewState)
    builder.add_node("plan_interview", plan_interview)
    builder.add_node("prepare_turn", prepare_turn)
    builder.add_node("prepare_follow_up", prepare_follow_up)
    builder.add_node("wait_for_answer", wait_for_answer)
    builder.add_node("decide", decide)
    builder.add_edge(START, "plan_interview")
    builder.add_edge("plan_interview", "prepare_turn")
    builder.add_edge("prepare_turn", "wait_for_answer")
    builder.add_edge("prepare_follow_up", "wait_for_answer")
    builder.add_edge("wait_for_answer", "decide")
    builder.add_conditional_edges(
        "decide",
        lambda state: state["route"],
        {"follow_up": "prepare_follow_up", "next_question": "prepare_turn", "finish": END},
    )
    return builder.compile(checkpointer=checkpointer)
