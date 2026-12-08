# Task Tracker

A board where tasks move through planning, execution and review. The visible clock surface reports the current time for a region chosen by the viewer.

## Language

**Часы**:
A display of the current time in a specified time zone.
_Avoid_: Timer, stopwatch

**Часовой пояс**:
A named region with rules determining local time, including seasonal changes.
_Avoid_: UTC offset, city time

**Смещение UTC**:
The difference between local time and UTC at a particular instant, which need not uniquely identify a time zone.
_Avoid_: Time zone, GMT zone
