---
title: "fastmob"
url: "https://github.com/gefgu/fastmob"
tag: "python · rust"
order: 1
---

Fastkit-Mobility is a Rust-accelerated Python library published on PyPI as `fastmob`. It helps researchers clean GPS traces, find stops and trips, compute movement measures, route on road and rail networks, and simulate mobility. Works with pandas and Polars through Narwhals, and many measures follow scikit-mobility's names.

```bash
pip install fastmob
```

[docs](https://gefgu.github.io/fastmob/) · [pypi](https://pypi.org/project/fastmob/) · [github](https://github.com/gefgu/fastmob) · [NetMob 2026 paper](https://inria.hal.science/hal-05755990)

The [benchmark walkthrough](/blog/why-fastkit-mobility-is-so-much-faster/) compares jump-length computation with scikit-mobility on approximately four million Brightkite check-ins and explains how input ordering affects timings.
