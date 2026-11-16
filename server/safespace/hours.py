from safespace.schemas import QuietHours, TimeRange

WEEKDAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


def hours_to_ranges(hours: set[int]) -> list[TimeRange]:
    selected = {hour for hour in hours if 0 <= hour <= 23}
    if not selected:
        return []
    runs: list[tuple[int, int]] = []
    start: int | None = None
    for hour in range(24):
        if hour in selected and start is None:
            start = hour
        elif hour not in selected and start is not None:
            runs.append((start, hour))
            start = None
    if start is not None:
        runs.append((start, 24))
    if len(runs) >= 2 and runs[0][0] == 0 and runs[-1][1] == 24:
        first = runs.pop(0)
        last = runs.pop()
        runs.append((last[0], first[1]))
    return [TimeRange(start=_clock(begin), end=_clock(end)) for begin, end in runs]


def ranges_to_hours(ranges: list[TimeRange]) -> set[int]:
    hours: set[int] = set()
    for item in ranges:
        start = int(item.start[:2])
        end = int(item.end[:2])
        if start < end:
            hours.update(range(start, end))
        elif start > end:
            hours.update(range(start, 24))
            hours.update(range(0, end))
    return hours


def quiet_from_grid(grid: dict[str, set[int]]) -> QuietHours:
    payload = {day: hours_to_ranges(grid.get(day, set())) for day in WEEKDAYS}
    return QuietHours.model_validate(payload)


def _clock(hour: int) -> str:
    return f"{hour:02d}:00"
