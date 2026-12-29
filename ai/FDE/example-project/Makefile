PYTHON ?= python
MODE ?= development
.PHONY: init config start stop migrate backup restore healthcheck smoke-test
init:
	$(PYTHON) scripts/manage.py init --mode $(MODE)
config start stop migrate backup healthcheck smoke-test:
	$(PYTHON) scripts/manage.py $@
restore:
	$(PYTHON) scripts/manage.py restore "$(FILE)" "$(TARGET)"
