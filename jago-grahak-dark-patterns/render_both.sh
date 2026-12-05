#!/bin/bash
# renders the contest version (no handle) and the Instagram version (with handle)
cd "$(dirname "$0")"
python3 make.py script.json > out/render_contest.log 2>&1 && echo CONTEST_DONE >> out/render_contest.log
python3 make.py script_insta.json > out/render_insta.log 2>&1 && echo INSTA_DONE >> out/render_insta.log
