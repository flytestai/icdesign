"""在实训包目录运行 python lesson.py 11。仅使用教学数据，不访问设计库。"""
import argparse
import csv
from pathlib import Path
import random

DATA = Path(__file__).resolve().parent / "cases"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lesson", type=int, choices=range(1, 42), metavar="课号")
    n = parser.parse_args().lesson
    lines = (DATA / "lessons.txt").read_text(encoding="utf-8").splitlines()
    _, bank, question, correct, other, reason, *prompts, goal = next(
        row.split("|") for row in lines if row.startswith(f"{n}|"))
    print(f"第 {n} 课 · 教学数据 · 关联面试题 {bank}\n{goal}")
    with (DATA / "extensions.csv").open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            if str(n) in row["lessons"].split():
                print(row["case"], row["object"], row["observation"])
    options = [correct, other]
    random.shuffle(options)
    print(f"\n{question}\n1. {options[0]}\n2. {options[1]}")
    choice = input("输入 1 或 2 > ").strip()
    while choice not in ("1", "2"):
        choice = input("请重新输入 1 或 2 > ").strip()
    print("正确" if options[int(choice)-1] == correct else "需要复习", correct, reason)
    for prompt in prompts:
        q, a = prompt.split("？", 1)
        input(f"\n{q}？先口述，再按回车看答案 ")
        print(a)
    print("请用自己的话写下结论、依据与复查对象。未上机的检查仍记为 NOT RUN。")


if __name__ == "__main__":
    main()
