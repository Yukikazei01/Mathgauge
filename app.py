"""MathGauge: Adaptive Elementary Mathematics Testing Platform.

Streamlit Frontend Application supporting:
- Screen 1: Student Onboarding & Dynamic Topic Selection.
- Screen 2: Interactive Adaptive Testing with LaTeX math rendering, dual-input response,
            and live ladder transitions.
- Screen 3: Post-Test Student Analytics Dashboard with Plotly visuals and diagnostic breakdown.
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

import streamlit as st

from adaptive_engine import AdaptiveSessionState, evaluate_and_adapt, get_next_question, MAX_QUESTIONS_PER_SESSION
from dashboard import render_dashboard
from database import (
    create_test_session,
    finalize_test_session,
    get_available_topics,
    get_session_responses,
    init_db,
    record_student_response,
    seed_questions,
)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Page configuration
st.set_page_config(
    page_title="MathGauge | Adaptive Elementary Math Platform",
    page_icon="📐",
    layout="wide",
    initial_sidebar_state="expanded",
)


def initialize_session_state() -> None:
    """Initialize persistent Streamlit session state keys."""
    # Ensure database is created and seeded
    init_db()
    seed_questions()

    if "app_mode" not in st.session_state:
        # Modes: "ONBOARDING", "TESTING", "DASHBOARD"
        st.session_state.app_mode = "ONBOARDING"

    if "adaptive_state" not in st.session_state:
        st.session_state.adaptive_state = None

    if "current_question" not in st.session_state:
        st.session_state.current_question = None

    if "last_evaluation" not in st.session_state:
        st.session_state.last_evaluation = None

    if "current_item_number" not in st.session_state:
        st.session_state.current_item_number = 1

    if "session_completed" not in st.session_state:
        st.session_state.session_completed = False


def reset_to_onboarding() -> None:
    """Reset the session state to start a new assessment."""
    st.session_state.app_mode = "ONBOARDING"
    st.session_state.adaptive_state = None
    st.session_state.current_question = None
    st.session_state.last_evaluation = None
    st.session_state.current_item_number = 1
    st.session_state.session_completed = False
    st.rerun()


# -----------------------------------------------------------------------------
# Screen 1: Student Onboarding & Topic Selection
# -----------------------------------------------------------------------------
def render_onboarding_screen() -> None:
    """Render Student Onboarding, ID input, and Math Topic Selection dropdown."""
    st.markdown(
        """
        <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #1e3a8a; margin-bottom: 4px;">📐 MathGauge</h1>
            <p style="font-size: 1.15rem; color: #475569;">
                Adaptive Diagnostic Elementary Mathematics Testing Platform
            </p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    col_center = st.columns([1, 2, 1])[1]
    with col_center:
        st.markdown("### 🎒 Student Check-in")
        st.info("Welcome! Enter your details and pick a topic to start your diagnostic ladder assessment.")

        with st.form("onboarding_form", clear_on_submit=False):
            student_name = st.text_input(
                "Full Name",
                placeholder="e.g., Maria Santos",
                help="Enter your student full name.",
            )
            student_id = st.text_input(
                "Student ID / LRN",
                placeholder="e.g., LRN-104928",
                help="Enter your unique Learner Reference Number or Student ID.",
            )

            # Query dynamic math topics from database
            topics = get_available_topics()
            if not topics:
                topics = [
                    "Whole Numbers & Operations",
                    "Fractions",
                    "Decimals",
                    "Measurement",
                    "Geometry",
                    "Patterns & Problem-Solving",
                ]

            selected_topic = st.selectbox(
                "Select Math Topic",
                options=topics,
                index=0,
                help="Choose the mathematical domain to assess.",
            )

            start_btn = st.form_submit_button("🚀 Start Adaptive Assessment", use_container_width=True)

            if start_btn:
                if not student_name.strip():
                    st.error("Please enter your Student Name before starting.")
                    return
                if not student_id.strip():
                    st.error("Please enter your Student ID / LRN before starting.")
                    return

                # Create new test session in DB
                new_session_id = f"mg_{uuid.uuid4().hex[:8]}"
                create_test_session(
                    session_id=new_session_id,
                    student_id=student_id.strip(),
                    student_name=student_name.strip(),
                    main_topic=selected_topic,
                )

                # Initialize Adaptive Session State
                # Ladder starts strictly at 'Beginning' difficulty
                adaptive_state = AdaptiveSessionState(
                    session_id=new_session_id,
                    student_id=student_id.strip(),
                    student_name=student_name.strip(),
                    main_topic=selected_topic,
                    current_tier="Beginning",
                )

                # Pull first question
                first_q = get_next_question(adaptive_state)
                if not first_q:
                    st.error(f"No questions found in the database for topic '{selected_topic}'.")
                    return

                st.session_state.adaptive_state = adaptive_state
                st.session_state.current_question = first_q
                st.session_state.current_item_number = 1
                st.session_state.app_mode = "TESTING"
                st.rerun()


# -----------------------------------------------------------------------------
# Screen 2: Interactive Student Testing Interface
# -----------------------------------------------------------------------------
def render_testing_screen() -> None:
    """Render question card with LaTeX, dual input fields, and live ladder status."""
    state: AdaptiveSessionState = st.session_state.adaptive_state
    question = st.session_state.current_question

    if not state or not question:
        st.warning("Session expired or no question active.")
        if st.button("Return to Check-in"):
            reset_to_onboarding()
        return

    # 1. Top Navigation Bar with Student info, Topic, and Current Tier badge
    tier_colors = {
        "Beginning": ("#dbeafe", "#1e40af"),
        "Developing": ("#fef9c3", "#854d0e"),
        "Proficient": ("#dcfce7", "#166534"),
    }
    bg_col, text_col = tier_colors.get(state.current_tier, ("#f1f5f9", "#334155"))

    st.markdown(
        f"""
        <div style="display: flex; justify-content: space-between; align-items: center; 
                    background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; 
                    padding: 12px 20px; margin-bottom: 20px;">
            <div>
                <span style="font-size: 0.9rem; color: #64748b;">Learner:</span>
                <strong style="font-size: 1.05rem; color: #0f172a; margin-left: 6px;">{state.student_name}</strong>
                <span style="margin: 0 10px; color: #cbd5e1;">|</span>
                <span style="font-size: 0.9rem; color: #64748b;">Topic:</span>
                <strong style="font-size: 1.05rem; color: #0f172a; margin-left: 6px;">{state.main_topic}</strong>
            </div>
            <div>
                <span style="font-size: 0.85rem; color: #64748b; margin-right: 8px;">Competency Tier:</span>
                <span style="background-color: {bg_col}; color: {text_col}; font-weight: 700; 
                             padding: 4px 12px; border-radius: 9999px; font-size: 0.95rem; border: 1px solid {text_col}33;">
                    {state.current_tier}
                </span>
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )

    # Sidebar: Ladder adaptation status monitor
    with st.sidebar:
        st.markdown("### 🪜 Adaptive Ladder Status")
        max_target = state.max_questions if state else MAX_QUESTIONS_PER_SESSION
        st.markdown(f"**Item Progress:** Question {st.session_state.current_item_number} of {max_target}")
        progress_val = min(1.0, (st.session_state.current_item_number - 1) / max_target)
        st.progress(progress_val)
        st.markdown(f"**Current Level:** `{state.current_tier}`")
        st.markdown(f"**Consecutive Correct:** `{state.consecutive_correct} / 2`")
        st.markdown(f"**Consecutive Incorrect:** `{state.consecutive_incorrect} / 2`")
        
        st.divider()
        st.markdown(
            """
            **Ladder Rules:**
            - **Promotion:** 2 consecutive correct (both numerical + valid reasoning) ➔ ⬆️ Move Up Tier
            - **Demotion:** 2 consecutive incorrect ➔ ⬇️ Move Down Tier
            - Otherwise: Maintain Tier
            """
        )
        st.divider()
        if st.button("🏁 Finish Test Now", use_container_width=True, type="secondary"):
            finish_test_session()

    # Feedback from previous item if just submitted
    if st.session_state.last_evaluation:
        last_eval = st.session_state.last_evaluation
        if last_eval.action_taken == "PROMOTED":
            st.success(f"🎉 **Great job!** 2 consecutive correct responses! Promoted to **{last_eval.new_tier}** tier!")
        elif last_eval.action_taken == "DEMOTED":
            st.warning(f"⚠️ Adjusted difficulty down to **{last_eval.new_tier}** tier to reinforce core concepts.")
        elif last_eval.is_fully_correct:
            st.info(f"✨ **Correct!** Keep going! (Consecutive correct: {last_eval.consecutive_correct}/2)")
        else:
            st.info(f"📌 Item evaluated. Review your approach and try the next question.")

    # 2. Question Display Card with clean LaTeX rendering
    st.markdown(
        f"""
        <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin-bottom: 20px;">
            <div style="font-size: 0.85rem; color: #64748b; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.05em;">
                Question {st.session_state.current_item_number} of {state.max_questions} &nbsp;•&nbsp; Grade {question['grade_level']} &nbsp;•&nbsp; Tier: {question['competency_level']}
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )

    # Use st.markdown with native LaTeX support ($...$ and $$...$$)
    st.markdown(f"### {question['question_text']}")

    # 3. Dual-Input Collection Form
    with st.form(key=f"question_form_{question['question_id']}", clear_on_submit=False):
        st.markdown("#### ✍️ Your Solution & Reasoning")
        
        col_ans, col_hint = st.columns([2, 1])
        with col_ans:
            student_answer = st.text_input(
                "Numerical / Short Answer",
                placeholder="e.g., 3/4, 0.75, 288, 30 cm, 45 pesos",
                help="Enter your final numerical answer or simplified fraction.",
            )
        with col_hint:
            st.caption(
                "💡 **Input Format Tips:**\n"
                "- Integers or Decimals: `42`, `0.5`, `3.14`\n"
                "- Fractions or Mixed: `3/4`, `5/6`, `1 1/2`\n"
                "- Units like `cm`, `pesos`, `%` are automatically handled."
            )

        student_explanation = st.text_area(
            "Written Reasoning & Explanation",
            placeholder="Explain how you solved this step-by-step (e.g., 'First, I multiplied 24 by 12 using the distributive property...')",
            height=120,
            help="Describe your intermediate mathematical steps and reasoning.",
        )

        col_submit, col_finish = st.columns([3, 1])
        with col_submit:
            submit_btn = st.form_submit_button("✅ Submit Answer", use_container_width=True, type="primary")
        with col_finish:
            finish_btn = st.form_submit_button("🏁 Finish Test", use_container_width=True)

        if finish_btn:
            finish_test_session()
            return

        if submit_btn:
            if not student_answer.strip():
                st.error("Please enter your numerical answer before submitting.")
                return
            if not student_explanation.strip():
                st.error("Please enter a short explanation of your reasoning.")
                return

            # Apply evaluation and ladder adaptive rules
            item_eval = evaluate_and_adapt(
                session_state=state,
                question=question,
                student_answer=student_answer.strip(),
                student_explanation=student_explanation.strip(),
            )

            # Persist to database
            resp_id = f"resp_{uuid.uuid4().hex[:8]}"
            record_student_response(
                response_id=resp_id,
                session_id=state.session_id,
                question_id=question["question_id"],
                student_answer=student_answer.strip(),
                student_explanation=student_explanation.strip(),
                numerical_correctness=item_eval.numerical_result.is_correct,
                reasoning_quality_score=item_eval.reasoning_result.score,
                assigned_tier=question["competency_level"],
            )

            st.session_state.last_evaluation = item_eval

            # Check if 10 questions cap reached (or questions exhausted)
            total_answered = len(state.answered_question_ids)
            if total_answered >= state.max_questions:
                st.session_state.current_question = None
                finish_test_session()
                return

            st.session_state.current_item_number += 1

            # Fetch next adaptive question
            next_q = get_next_question(state)
            if next_q is None:
                # All questions for this topic exhausted
                st.session_state.current_question = None
                finish_test_session()
            else:
                st.session_state.current_question = next_q
                st.rerun()


def finish_test_session() -> None:
    """Finalize the active test session and transition to the Dashboard screen."""
    state: AdaptiveSessionState = st.session_state.adaptive_state
    if state:
        finalize_test_session(
            session_id=state.session_id,
            final_tier=state.current_tier,
        )
    st.session_state.app_mode = "DASHBOARD"
    st.session_state.session_completed = True
    st.rerun()


# -----------------------------------------------------------------------------
# Screen 3: Post-Test Student Analytics Dashboard
# -----------------------------------------------------------------------------
def render_dashboard_screen() -> None:
    """Render the post-test analytics dashboard."""
    state: AdaptiveSessionState = st.session_state.adaptive_state
    if not state:
        st.warning("No session data available.")
        if st.button("Start New Test"):
            reset_to_onboarding()
        return

    # Fetch recorded responses from the database
    responses = get_session_responses(state.session_id)

    session_summary = {
        "session_id": state.session_id,
        "student_id": state.student_id,
        "student_name": state.student_name,
        "main_topic": state.main_topic,
        "final_competency_tier": state.current_tier,
    }

    # Render Plotly charts and metrics
    render_dashboard(session_summary=session_summary, responses=responses)

    st.markdown("<br>", unsafe_allow_html=True)
    col_new_test = st.columns([1, 2, 1])[1]
    with col_new_test:
        if st.button("🔄 Start Another Assessment", use_container_width=True, type="primary"):
            reset_to_onboarding()


# -----------------------------------------------------------------------------
# Main Application Router
# -----------------------------------------------------------------------------
def main() -> None:
    """Main Streamlit application entry point."""
    initialize_session_state()

    mode = st.session_state.app_mode
    if mode == "ONBOARDING":
        render_onboarding_screen()
    elif mode == "TESTING":
        render_testing_screen()
    elif mode == "DASHBOARD":
        render_dashboard_screen()
    else:
        render_onboarding_screen()


if __name__ == "__main__":
    main()