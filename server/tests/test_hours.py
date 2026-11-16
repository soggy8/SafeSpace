from safespace.hours import hours_to_ranges, ranges_to_hours
from safespace.schemas import TimeRange


def test_bedtime_wraps_midnight() -> None:
    ranges = hours_to_ranges({21, 22, 23, 0, 1, 2, 3, 4, 5, 6})
    assert ranges == [TimeRange(start="21:00", end="07:00")]
    assert ranges_to_hours(ranges) == {0, 1, 2, 3, 4, 5, 6, 21, 22, 23}


def test_all_day_is_one_range() -> None:
    ranges = hours_to_ranges(set(range(24)))
    assert ranges == [TimeRange(start="00:00", end="24:00")]
