"""Inspect lesson CSVs without an EDA installation. Uses Python's standard library."""
import argparse
import csv
from decimal import Decimal, InvalidOperation
from pathlib import Path


ROOT = Path(__file__).resolve().parent
FIELDS = ('check', 'view', 'mode', 'corner', 'unit')
STATES = {'PASS', 'FAIL', 'NOT RUN', 'WAIVER', 'N/A'}


def read_rows(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def timing_rows(path):
    rows = read_rows(path)
    if not rows or len({(r['design'], r['revision'], r['stage'], r['conditions']) for r in rows}) != 1:
        raise ValueError('Each file must describe one design revision, stage and set of conditions.')
    indexed = {}
    for row in rows:
        key = tuple(row[field] for field in FIELDS)
        if key in indexed:
            raise ValueError(f'Duplicate report row: {key}')
        indexed[key] = row
    return indexed


def compare(before_path, after_path):
    before, after = timing_rows(before_path), timing_rows(after_path)
    left, right = next(iter(before.values())), next(iter(after.values()))
    if any(left[field] != right[field] for field in ('design', 'stage', 'conditions')) or before.keys() != after.keys():
        raise ValueError('Design, analysis conditions and the complete set of views must match.')

    problems = []
    for key, old in before.items():
        new = after[key]
        unit = key[-1]
        old_wns, new_wns = Decimal(old['wns']), Decimal(new['wns'])
        old_tns, new_tns = Decimal(old['tns']), Decimal(new['tns'])
        old_paths, new_paths = int(old['violating_paths']), int(new['violating_paths'])
        print(f"{new['view']} {new['check']}: WNS {old_wns} -> {new_wns} {unit}; "
              f"TNS {old_tns} -> {new_tns} {unit}; violations {old_paths} -> {new_paths}")
        if new_wns < old_wns or new_tns < old_tns or new_paths > old_paths:
            problems.append(f"{new['view']} {new['check']}: regression")
        elif new_wns < 0 or new_tns < 0 or new_paths:
            problems.append(f"{new['view']} {new['check']}: violations remain")
    if problems:
        print('HOLD: ' + '; '.join(problems))
        return 2
    print('PASS: compared timing checks only. Use the handoff matrix for other checks.')
    return 0


def summary(path):
    rows = read_rows(path)
    if not rows:
        raise ValueError('The handoff matrix has no evidence rows.')
    for row in rows:
        if row['status'] not in STATES:
            raise ValueError(f"Invalid status for {row['checkpoint']}: {row['status']}")
        if row['status'] in {'PASS', 'WAIVER', 'N/A'} and not all(row[field].strip() for field in ('evidence', 'design_revision', 'owner')):
            raise ValueError(f"Incomplete evidence for {row['checkpoint']}")
        if row['status'] == 'WAIVER' and not row['approval'].strip():
            raise ValueError(f"Waiver lacks approval for {row['checkpoint']}")
        print(f"{row['checkpoint']}: {row['check']} / {row['status']} / {row['evidence']}")
    ready = all(row['status'] in {'PASS', 'WAIVER', 'N/A'} for row in rows)
    print('Review result: ' + ('recorded items clear' if ready else 'open items remain'))
    return 0 if ready else 2


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='action', required=True)
    commands = sub.add_parser('compare')
    commands.add_argument('before', type=Path)
    commands.add_argument('after', type=Path)
    matrix = sub.add_parser('summary')
    matrix.add_argument('matrix', type=Path, nargs='?', default=ROOT / 'cases' / 'handoff-sample.csv')
    args = parser.parse_args()
    try:
        return compare(args.before, args.after) if args.action == 'compare' else summary(args.matrix)
    except (KeyError, InvalidOperation, ValueError, OSError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    raise SystemExit(main())
