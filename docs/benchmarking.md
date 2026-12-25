# Benchmarking and analysis

```bash
# Benchmark: open-loop, then closed-loop (variant ids gain a -CL suffix)
# Build the 300-question MedQA benchmark (original options and answer key; scored by exact option)
uv run python -m scripts.build_medqa_benchmark

# Estimate tokens, cost and time from the stored 150-case runs; nothing is called
uv run govbench --benchmark benchmarks/medqa_300.json --provider nvidia --judge-provider nvidia \
    --judge-model nvidia/nemotron-3-super-120b-a12b --loop-modes open,closed \
    --no-resume --db-path results/benchmark_results.db --dry-run

# Run open and closed loop, with a judge that is a different model from the generator (uses paid API calls)
uv run govbench --benchmark benchmarks/medqa_300.json --provider nvidia --judge-provider nvidia \
    --judge-model nvidia/nemotron-3-super-120b-a12b --loop-modes open,closed --seed 42 \
    --db-path results/medqa_v2.db

# Measured re-analysis: results/rigor_report.json and paper/tables/rigor_*.{csv,tex}
uv run govbench-rigor

# Paper: figures from the report, a check that every number in the paper is in the report, then compile (needs tectonic or pdflatex)
uv run govbench-figures
uv run python -m scripts.check_paper_numbers
uv run python scripts/build_paper.py

# Prompt-injection evaluation against a live provider (uses paid API calls)
uv run python -m scripts.run_injection_eval --provider groq

# Tests and a concurrency smoke test
uv run pytest
python3 scripts/rescore_medqa.py          # re-score the MedQA runs, no model calls
(cd client && npm test && npm run lint)   # website tests
uv run python -m scripts.load_test --requests 200 --concurrency 16
```

The benchmark runner is strict: a failed live call skips that run rather than recording simulated output. Variants run
one at a time so latency is measured without contention, interrupted runs resume where they stopped, and every run
records the model, temperature and seed of each step.

`uv run ruff check .` is configured but currently reports about 580 findings, mostly older type-hint style and import
order. Live runs, the judge, the injection evaluation and the paper build were not re-run in the latest check, because
they need provider keys or a LaTeX compiler.

[Back to the README](../README.md)
