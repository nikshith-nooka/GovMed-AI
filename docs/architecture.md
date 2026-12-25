# Architecture

The pipeline diagram and the table of governance levels are in the [README](../README.md#how-it-works).

## Components

![Architecture: the browser client calls the FastAPI server, which sends custom cases through an identifier check to the agent pipeline. The pipeline uses the LLM client and 14 fixed rules. Results go to SQLite, and the command-line tools write the benchmark results.](architecture.svg)

One FastAPI process serves the research API locally; the public website is a separate static build. All storage is local SQLite and JSON files; there is no
hosted database, user account system or cloud deployment. Model providers are called only when a key is set.

## Analysing a case

![Sequence: the workspace posts a case, the server validates it and starts a background job, the pipeline calls the model for extraction, diagnosis, checks and an optional revision, applies the rules, and the workspace polls until the result is ready.](case-analysis.svg)

[Back to the README](../README.md)
