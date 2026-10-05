"""Post-Test Student Analytics Dashboard for MathGauge.

Renders:
1. Key Metric Cards: Overall Accuracy (%), Total Questions Attempted, Final Achieved Competency Tier, Average Reasoning Quality Score.
2. Difficulty Progression Line Chart: Visual timeline showing how the student moved across tiers ('Beginning' -> 'Developing' -> 'Proficient').
3. Item Breakdown Table: Detailed display of question text, student answer, correctness status, reasoning score, and automated feedback.
"""

from __future__ import annotations

from typing import Any, List

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

TIER_ORDER = ["Beginning", "Developing", "Proficient"]
TIER_MAP = {"Beginning": 1, "Developing": 2, "Proficient": 3}
REVERSE_TIER_MAP = {1: "Beginning", 2: "Developing", 3: "Proficient"}


def render_dashboard(session_summary: dict[str, Any], responses: List[dict[str, Any]]) -> None:
    """Render the full post-test visual analytics dashboard."""
    st.markdown("## 📊 MathGauge Diagnostic Assessment Summary")
    st.markdown(
        f"**Student:** `{session_summary.get('student_name', 'Student')}` (ID: `{session_summary.get('student_id', 'N/A')}`) "
        f"&nbsp;|&nbsp; **Topic:** `{session_summary.get('main_topic', 'Mathematics')}`"
    )
    st.divider()

    if not responses:
        st.warning("No item responses found for this test session.")
        return

    # -------------------------------------------------------------------------
    # 1. Compute Analytics Metrics
    # -------------------------------------------------------------------------
    total_attempted = len(responses)
    num_correct_count = sum(1 for r in responses if r.get("numerical_correctness") == 1)
    overall_accuracy = (num_correct_count / total_attempted * 100.0) if total_attempted > 0 else 0.0

    reasoning_scores = [float(r.get("reasoning_quality_score", 0.0)) for r in responses]
    avg_reasoning = (sum(reasoning_scores) / total_attempted) if total_attempted > 0 else 0.0

    final_tier = session_summary.get("final_competency_tier") or responses[-1].get("assigned_tier", "Beginning")

    # -------------------------------------------------------------------------
    # 2. Key Metric Cards (KPIs)
    # -------------------------------------------------------------------------
    col1, col2, col3, col4 = st.columns(4)
    with col1:
        st.metric(
            label="🎯 Overall Accuracy",
            value=f"{overall_accuracy:.1f}%",
            delta=f"{num_correct_count}/{total_attempted} Correct",
        )
    with col2:
        st.metric(
            label="📝 Questions Attempted",
            value=total_attempted,
            delta="Completed",
        )
    with col3:
        badge_color = "🟢" if final_tier == "Proficient" else ("🟡" if final_tier == "Developing" else "🔵")
        st.metric(
            label="🏆 Final Competency Tier",
            value=f"{badge_color} {final_tier}",
        )
    with col4:
        st.metric(
            label="🧠 Avg Reasoning Quality",
            value=f"{avg_reasoning:.2f} / 1.0",
            delta="Sound & Valid" if avg_reasoning >= 0.7 else ("Partial" if avg_reasoning >= 0.4 else "Needs Focus"),
        )

    st.markdown("<br>", unsafe_allow_html=True)

    # -------------------------------------------------------------------------
    # 3. Difficulty Progression Line Chart (Plotly)
    # -------------------------------------------------------------------------
    st.subheader("📈 Ladder Adaptive Difficulty Progression")
    st.caption("Visualizes tier movements (Beginning ➔ Developing ➔ Proficient) across attempted test items.")

    df_chart = []
    for idx, r in enumerate(responses, start=1):
        tier_str = r.get("assigned_tier", "Beginning")
        df_chart.append({
            "Item": f"Item #{idx}",
            "Item_Num": idx,
            "Tier": tier_str,
            "Tier_Level": TIER_MAP.get(tier_str, 1),
            "Correct": "✅ Correct" if r.get("numerical_correctness") == 1 else "❌ Incorrect",
            "Reasoning": f"{r.get('reasoning_quality_score', 0):.2f}",
            "Question": r.get("question_text", ""),
        })

    chart_data = pd.DataFrame(df_chart)

    # Build customized Plotly figure
    fig = go.Figure()

    # Base line connection
    fig.add_trace(
        go.Scatter(
            x=chart_data["Item_Num"],
            y=chart_data["Tier_Level"],
            mode="lines+markers",
            name="Competency Path",
            line=dict(color="#2563eb", width=3, shape="linear"),
            marker=dict(
                size=14,
                color=chart_data["Tier_Level"],
                colorscale=[[0, "#3b82f6"], [0.5, "#eab308"], [1.0, "#22c55e"]],
                showscale=False,
                line=dict(width=2, color="#ffffff"),
            ),
            hovertext=[
                f"<b>Item #{row['Item_Num']}</b><br>Tier: {row['Tier']}<br>Result: {row['Correct']}<br>Reasoning Score: {row['Reasoning']}"
                for _, row in chart_data.iterrows()
            ],
            hoverinfo="text",
        )
    )

    # Add background reference bands for the 3 tiers
    fig.add_hrect(y0=0.5, y1=1.5, fillcolor="#eff6ff", opacity=0.4, line_width=0, annotation_text="Beginning (Tier 1)", annotation_position="top left")
    fig.add_hrect(y0=1.5, y1=2.5, fillcolor="#fefce8", opacity=0.4, line_width=0, annotation_text="Developing (Tier 2)", annotation_position="top left")
    fig.add_hrect(y0=2.5, y1=3.5, fillcolor="#f0fdf4", opacity=0.4, line_width=0, annotation_text="Proficient (Tier 3)", annotation_position="top left")

    fig.update_layout(
        height=380,
        margin=dict(l=40, r=40, t=20, b=40),
        xaxis=dict(
            title="Question Sequence",
            tickmode="linear",
            tick0=1,
            dtick=1,
            gridcolor="#e2e8f0",
        ),
        yaxis=dict(
            title="Competency Tier",
            tickvals=[1, 2, 3],
            ticktext=["Beginning", "Developing", "Proficient"],
            range=[0.7, 3.3],
            gridcolor="#e2e8f0",
        ),
        plot_bgcolor="#ffffff",
        paper_bgcolor="#ffffff",
    )

    st.plotly_chart(fig, use_container_width=True)

    # -------------------------------------------------------------------------
    # 4. Item Breakdown Table
    # -------------------------------------------------------------------------
    st.subheader("📋 Item-by-Item Diagnostic Breakdown")
    st.caption("Detailed view of student solutions, verification outcomes, and NLP reasoning feedback.")

    table_records = []
    for idx, r in enumerate(responses, start=1):
        num_ok = r.get("numerical_correctness") == 1
        score = float(r.get("reasoning_quality_score", 0.0))
        
        # Feedback determination
        if score >= 0.75:
            nlp_feedback = "Sound reasoning with solid logical alignment."
        elif score >= 0.40:
            nlp_feedback = "Partial justification; steps present but could be more explicit."
        else:
            nlp_feedback = "Flawed or missing justification steps."

        table_records.append({
            "Item #": idx,
            "Question Text": r.get("question_text", ""),
            "Tier": r.get("assigned_tier", "Beginning"),
            "Student Answer": r.get("student_answer", ""),
            "Correct Answer": r.get("correct_answer", ""),
            "Accuracy": "✅ Correct" if num_ok else "❌ Incorrect",
            "Reasoning Score": f"{score:.2f}",
            "Automated NLP Feedback": nlp_feedback,
        })

    df_table = pd.DataFrame(table_records)

    # Display clean styled table using st.dataframe
    st.dataframe(
        df_table,
        use_container_width=True,
        hide_index=True,
        column_config={
            "Item #": st.column_config.NumberColumn(width="small"),
            "Tier": st.column_config.TextColumn(width="small"),
            "Accuracy": st.column_config.TextColumn(width="small"),
            "Reasoning Score": st.column_config.TextColumn(width="small"),
            "Question Text": st.column_config.TextColumn(width="large"),
            "Automated NLP Feedback": st.column_config.TextColumn(width="large"),
        },
    )

    # -------------------------------------------------------------------------
    # 5. Expandable Detailed Inspection
    # -------------------------------------------------------------------------
    with st.expander("🔍 Deep-Dive: Student Explanations & Canonical Reasoning"):
        for idx, r in enumerate(responses, start=1):
            st.markdown(f"#### Item #{idx} ({r.get('assigned_tier', 'Beginning')})")
            st.markdown(f"**Prompt:** {r.get('question_text', '')}")
            st.markdown(f"- **Student Answer:** `{r.get('student_answer', '')}` &nbsp;|&nbsp; **Expected:** `{r.get('correct_answer', '')}`")
            st.markdown(f"- **Student Written Reasoning:** *\"{r.get('student_explanation', '')}\"*")
            st.markdown(f"- **Canonical Step-by-Step:** {r.get('expected_reasoning', '')}")
            st.markdown(f"- **Reasoning Quality:** `{r.get('reasoning_quality_score', 0):.2f}/1.0`")
            st.divider()