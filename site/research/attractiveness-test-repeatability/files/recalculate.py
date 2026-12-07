"""Recompute the reported ranges, paired changes and worked example from CSV."""
import csv
import json
import sys
from collections import Counter, defaultdict
from decimal import Decimal as N, ROUND_CEILING, ROUND_FLOOR
from pathlib import Path
from statistics import median

def good(row):
    return row["status"] in {"scored", "scored_after_caution"}

def pair(row):
    return N(row["low"]), N(row["high"])

def midpoint(row):
    return sum(pair(row)) / 2

def crop_mean(row):
    return (N(row["crop1_ui"]) + N(row["crop2_ui"])) / 2

def rollup(rows):
    unit = lambda r: (r["group"], r["sample"], r["condition"], r["repeat"])
    primary = [r for r in rows if r["attempt"] == "1" or r["status"] == "not_started_missing_authorized_capture"]
    by_group = {g: [r for r in primary if r["group"] == g] for g in ("A", "B", "D")}
    rates = {}
    for g, rg in by_group.items():
        first = [r for r in rg if r["status"] != "not_started_missing_authorized_capture"]
        rates[g] = {
            "planned": len(rg), "attempted_first": len(first),
            "scored_first": sum(good(r) for r in first),
            "warnings": Counter(r["warning"] for r in first if r["warning"]),
            "failures": Counter(r["reason"] for r in first if not good(r)),
            "retries": sum(r["attempt"] not in ("","1") and r["group"]==g for r in rows),
        }
    resolved = {unit(r):r for r in by_group["A"]+by_group["D"]+by_group["B"]}
    for r in rows:
        key=unit(r)
        if r["attempt"]!="1" and key in resolved and good(r) and not good(resolved[key]):
            resolved[key]=r
    repeats=defaultdict(list)
    conditions=defaultdict(dict)
    for r in resolved.values():
        if r["group"]=="A":
            repeats[r["sample"]].append(r)
        else:
            conditions[r["group"], r["sample"]][r["condition"]]=r
    repeated={}
    for sample, rr in sorted(repeats.items()):
        if len(rr)!=3 or not all(map(good,rr)):
            continue
        extent=lambda values:max(values)-min(values)
        repeated[sample]={
            "bands":[r["band"] for r in rr],
            "equal_bands":len({pair(r) for r in rr})==1,
            "midpoint_range":extent([midpoint(r) for r in rr]),
            "rounded_crop_ranges":[extent([N(r[f"crop{i}_ui"]) for r in rr]) for i in (1,2)],
            "raw_replay_crop_ranges":[
                extent([N(r[f"crop{i}_raw_replay"]) for r in rr]) if all(r[f"crop{i}_raw_replay"] for r in rr) else None for i in (1,2)
            ],
        }
    valid={}
    unmatched=[]
    for (g,sample), cc in sorted(conditions.items()):
        base, alternates = ("normalized_png", ["left_dimmed_png"]) if g=="D" else ("baseline", ["physical_side_light","physical_head_turn"])
        for variant in alternates:
            a,b=cc.get(base),cc.get(variant)
            if a and b and good(a) and good(b):
                valid[g,sample,variant]={
                    "base_band":a["band"],"new_band":b["band"],
                    "base_crops":(a["crop1_ui"],a["crop2_ui"]),"new_crops":(b["crop1_ui"],b["crop2_ui"]),
                    "base_warning":a["warning"],"new_warning":b["warning"],
                    "midpoint_delta":midpoint(b)-midpoint(a),
                    "low_delta":pair(b)[0]-pair(a)[0],"high_delta":pair(b)[1]-pair(a)[1],
                    "crop_mean_delta":crop_mean(b)-crop_mean(a),
                }
            else:
                unmatched.append([g,sample,variant,a["status"] if a else "missing",b["status"] if b else "missing"])
    def changes(group,variant):
        eligible={sample:rr for (g,sample,c),rr in valid.items() if (g,c)==(group,variant)}
        def stats(key):
            values=[rr[key] for rr in eligible.values()]
            return {"median_absolute":median(map(abs,values)),"min":min(values),"max":max(values)} if values else None
        return {"n":len(eligible),"band_changes":sum(x["base_band"]!=x["new_band"] for x in eligible.values()),
            "midpoint":stats("midpoint_delta"),"crop_mean_ui":stats("crop_mean_delta"),"pairs":eligible}
    example=next(r for r in primary if r["group"]=="A" and r["sample"]=="S02" and r["repeat"]=="1")
    scores, pieces = [], []
    for idx in (1,2):
        vals=[N(example[f"{key}_raw_{idx}"]) for key in ("symmetry","spacing","lower")]
        clamp=lambda v:min(N(1),max(N(0),v))
        fit=[clamp(1-vals[0]/N(".30")),clamp(1-abs(vals[1]-1)/N(".95")),clamp(1-abs(vals[2]-1/N(3))/N(".32"))]
        score=1+9*sum(v*w for v,w in zip(fit,map(N,(".50",".25",".25"))))
        assert abs(score-N(example[f"crop{idx}_raw_replay"]))<N("1e-12")
        scores.append(score)
        pieces.append({"inputs":vals,"fit":fit,"score":score})
    low=max(N(1),(min(scores)*2).to_integral_value(rounding=ROUND_FLOOR)/2)
    high=min(N(10),(max(scores)*2).to_integral_value(rounding=ROUND_CEILING)/2)
    assert (low,high)==pair(example)
    spreads=[x["midpoint_range"] for x in repeated.values()]
    return {"runs":rates,"repeatability":{
        "n":len(repeated),"same_bands":sum(x["equal_bands"] for x in repeated.values()),
        "median_midpoint_range":median(spreads),"max_midpoint_range":max(spreads),"samples":repeated,
    },"digital":changes("D","left_dimmed_png"),"physical_side_light":changes("B","physical_side_light"),
        "physical_head_turn":changes("B","physical_head_turn"),"unmatched":unmatched,
        "worked_example":{"per_crop":pieces,"published_range":[low,high]},
        "controls":[r for r in primary if r["group"]=="QC"],
        "readback_replays":[r for r in primary if r["group"]=="R"]}

if __name__=="__main__":
    with Path(sys.argv[1]).open(newline="") as file:
        print(json.dumps(rollup(list(csv.DictReader(file))),default=str,indent=2))
