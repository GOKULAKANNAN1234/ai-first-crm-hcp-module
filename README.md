# AI-First CRM HCP Module

Technical assignment submission for an AI-first Healthcare Professional CRM interaction logging screen.

The application uses a split-screen workflow:
- Left side: read-only interaction details form.
- Right side: AI assistant chat panel.

The form is not meant to be filled manually. The AI assistant controls and populates the form by processing natural language messages through a LangGraph agent and LLM-powered tools.

## Tech Stack

- Frontend: React, Vite, Redux Toolkit, Axios
- Backend: FastAPI, SQLAlchemy, Pydantic
- AI Agent: LangGraph, LangChain, Groq LLM
- Database: SQLAlchemy-compatible database through `DATABASE_URL`
- Testing: Pytest, Vite production build

## Main Features

- Split-screen Log Interaction UI.
- Natural language interaction logging.
- AI-filled HCP name, date, sentiment, products, topics, outcomes, next steps, notes, and brochure status.
- AI correction flow that updates only the fields mentioned by the user.
- Five LangGraph tools implemented and demonstrated:
  - Log Interaction Tool
  - Edit Interaction Tool
  - Retrieve HCP Data Tool
  - Recommend Next Action Tool
  - Generate Insights Tool
- Additional manager analytics support.
- Demo login with JWT authentication.

## LangGraph Architecture

```mermaid
flowchart TD
  A["User chat message"] --> B["intent_classifier"]
  B --> C{"route by intent"}
  C -->|log_interaction| D["Log Interaction Tool"]
  D --> E["Recommend Next Action Tool"]
  C -->|edit_interaction| F["Edit Interaction Tool"]
  C -->|retrieve_data| G["Retrieve HCP Data Tool"]
  C -->|get_recommendations| E
  C -->|get_insights| H["Generate Insights Tool"]
  C -->|manager_query| I["Manager Insights Tool"]
  C -->|general_query| J["General Response"]
  E --> K["finalize"]
  F --> K
  G --> K
  H --> K
  I --> K
  J --> K
```

The graph is implemented in:

```text
backend/app/agents/crm_agent.py
```

Tool implementations are in:

```text
backend/app/agents/tools/
```

## Project Structure

```text
backend/
  app/
    agents/
      crm_agent.py
      tools/
        log_interaction_tool.py
        edit_interaction_tool.py
        retrieve_hcp_data_tool.py
        recommend_next_action_tool.py
        generate_insights_tool.py
    api/
      routes/
    core/
    db/
    models/
    services/
  tests/
  requirements.txt
  .env.example

frontend/
  src/
    pages/
      LogInteraction.jsx
    redux/
    services/
    components/
  package.json
  .env.example
```

## Environment Setup

Do not commit real `.env` files.

Create backend environment file:

```bash
copy backend\.env.example backend\.env
```

Then update `backend/.env` with your local values:

```text
DATABASE_URL=mysql+pymysql://username:password@localhost:3306/ai_crm_hcp
SECRET_KEY=replace-with-a-long-random-secret
DEBUG=true
GROQ_API_KEY=replace-with-your-groq-api-key
MODEL_NAME=gemma2-9b-it
```

Create frontend environment file:

```bash
copy frontend\.env.example frontend\.env
```

Default frontend API URL:

```text
VITE_API_URL=http://localhost:8000/api
```

## Backend Setup

From the project root:

```bash
cd backend
python -m pip install -r requirements.txt
python seed_data.py
python -m uvicorn app.main:app --reload
```

Backend runs at:

```text
http://localhost:8000
```

API docs:

```text
http://localhost:8000/docs
```

## Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm.cmd run dev
```

Frontend runs at:

```text
http://localhost:5173
```

Demo login:

```text
username: admin
password: admin123
```

## Demo Prompts

Log Interaction Tool:

```text
Today I met with Dr. Smith and discussed product X efficiency. The sentiment was positive, and I shared the brochures. Please follow up next week with a study summary.
```

Edit Interaction Tool:

```text
Sorry, the name was actually Dr. John and the sentiment was negative.
```

Retrieve HCP Data Tool:

```text
Show the profile details and recent history for Dr. Rao.
```

Generate Insights Tool:

```text
Generate insights and patterns from recent HCP interactions.
```

Manager Analytics:

```text
Which doctors are most engaged and what topics are trending?
```

## Testing

Backend tests:

```bash
cd backend
pytest
```

Frontend production build:

```bash
cd frontend
npm.cmd run build
```

Verified locally:

```text
Backend tests: 5 passed
Frontend build: successful
```

## Security Notes

- Real API keys are stored only in local `.env` files.
- `.env` files are ignored by Git.
- `.env.example` files are safe to upload because they contain placeholders only.
- Do not upload `node_modules`, `dist`, logs, cache folders, or video files.

## Assignment Summary

This project implements the required AI-first CRM HCP Log Interaction screen. The user describes an HCP interaction in chat, and the LangGraph agent routes the request to the correct tool. The AI output automatically fills or corrects the form without manual field entry, satisfying the core assignment rule and the five-tool LangGraph requirement.
