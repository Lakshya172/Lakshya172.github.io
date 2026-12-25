// Illustrative, local requests only. Order follows tools/projects.py.
export const workflows = [
  [
    ["Context", "Read the prompt and load relevant memory."],
    ["Inference", "Choose an algorithm and plan a tool call."],
    ["Tools & data", "Query the database through a backend API."],
    ["Execution", "Run tasks in parallel and join their results."],
    ["Validation", "Check permissions and verify the output."],
  ],
  [
    ["Résumé", "Extract the candidate’s skills from a résumé."],
    ["Eligibility", "Check required criteria before ranking."],
    ["Catalogue", "Reuse the cached job vectors when inputs match."],
    ["Ranking", "Score the candidate with cosine similarity."],
    ["Results", "Return eligibility separately from the score."],
  ],
  [
    ["Perception", "Interpret the page on the user’s device."],
    ["Redaction", "Replace private details with placeholders."],
    ["Planning", "Send masked context to the remote planner."],
    ["Permit", "Bind a short-lived permit to the target."],
    ["Local action", "Check and consume the permit before a click."],
  ],
  [
    ["Checkout", "Load the review helper from trusted code."],
    ["Fixtures", "Check fixture paths and exact file contents."],
    ["Review copy", "Omit known fixtures only in temporary copies."],
    ["Analysis", "Inspect both revisions for parse failures."],
    ["Diagnostics", "Separate earlier failures from new findings."],
  ],
  [
    ["Request", "Open the store’s latest product listing."],
    ["REST API", "Route the catalogue request through Express."],
    ["Database", "Read the MongoDB creation index newest first."],
    ["Projection", "Leave galleries and videos off product cards."],
    ["Response", "Return the smaller list with primary photos."],
  ],
];
