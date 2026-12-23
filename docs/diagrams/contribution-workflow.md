# Contribution workflow

How work gets done on salt. The owner works from their phone, usually in the Claude app.
The lead agent (Claude, or another agent such as Codex when Claude is unavailable) triages each
task: hard code it does itself, easy code goes to DeepSeek, browser tasks go to Duet. The diagram
says "Claude"; any lead agent follows the same flow. Rules live in `AGENTS.md`.

```mermaid
flowchart LR
  you["Owner in the Claude app"]
  claude{"Claude: what kind of task?"}
  pull["Claude pulls latest code from GitHub"]
  hard["Claude codes in its cloud workspace (Claude Pro)"]
  push["Claude pushes its branch to GitHub"]
  branch["Claude pushes task to oc/ branch"]
  actions["GitHub Actions runner"]
  deepseek["DeepSeek V4 Flash does the coding"]
  review["Claude reviews and fixes"]
  duetPrompt["Claude writes a Duet instruction"]
  paste["Owner pastes it into Duet"]
  duet["Duet does it in its browser"]
  summary["Claude summarizes for the owner"]
  ship{"Owner: ship it?"}
  main[("salt main branch")]
  revise["Claude revises"]

  you -->|"describe a task"| claude
  claude -->|"hard code"| pull
  pull --> hard
  hard -->|"commits as it goes"| push
  push --> summary
  claude -->|"easy code"| branch
  branch -->|"push triggers"| actions
  actions --> deepseek
  deepseek -->|"commits back"| review
  review --> summary
  claude -->|"browser task"| duetPrompt
  duetPrompt --> paste
  paste --> duet
  duet -->|"owner shares the result"| you
  summary --> ship
  ship -->|"yes, merge"| main
  ship -->|"not yet"| revise
  revise --> summary

  classDef owner fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A
  classDef claudeNode fill:#FFEDD5,stroke:#EA580C,color:#7C2D12
  classDef cheap fill:#DCFCE7,stroke:#16A34A,color:#14532D
  classDef github fill:#F3F4F6,stroke:#4B5563,color:#111827
  classDef museNode fill:#F3E8FF,stroke:#9333EA,color:#581C87
  class you,ship,paste owner
  class claude,hard,review,summary,revise,duetPrompt claudeNode
  class deepseek cheap
  class pull,push,branch,actions,main github
  class duet museNode
```

Colors: blue = owner, orange = Claude, green = DeepSeek, gray = GitHub, purple = Duet.
