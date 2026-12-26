import importlib
import json
import math
import os
import sys
import traceback

# Directions
North = "North"
East = "East"
South = "South"
West = "West"


class Grounds:
    Camp = "Camp"
    Market = "Market"
    Forest = "Forest"
    Water = "Water"
    Grassland = "Grassland"
    Soil = "Soil"


class Entities:
    Wheat = "Wheat"
    Grass = "Wheat"
    Tree = "Tree"
    Stump = "Stump"
    Bush = "Bush"
    Carrot = "Carrot"
    Pumpkin = "Pumpkin"
    Dead_Pumpkin = "Dead_Pumpkin"
    Sunflower = "Sunflower"


class Items:
    Coins = "Coins"
    Wood = "Wood"
    Wheat = "Wheat"
    Carrot = "Carrot"
    Pumpkin = "Pumpkin"
    Water = "Water"
    Power = "Power"
    Food = "Food"
    Hay = "Wheat"


_USER_FILENAMES = ("main.py", "helpers.py")
_trace_counter = 0
_TRACE_CHECK_INTERVAL = 250
_TRACE_MAX_STEPS = 250000
_batch_mode = False


def _configure_mode(batch_mode):
    global _batch_mode
    _batch_mode = bool(batch_mode)


def _get_user_location():
    frame = sys._getframe(1)
    while frame is not None:
        fname = frame.f_code.co_filename
        base = os.path.basename(fname)
        if base in _USER_FILENAMES:
            return base, frame.f_lineno
        frame = frame.f_back
    return "main.py", 1


def _api(fn, *args):
    fname, lineno = _get_user_location()
    raw = _pyfarm_call(fn, json.dumps(list(args)), fname, lineno)
    if raw is None or raw == "":
        return None
    payload = json.loads(raw)
    if isinstance(payload, dict) and payload.get("__pyfarm_error__"):
        err_type = payload.get("type", "RuntimeError")
        msg = payload.get("message", "Execution error")
        if err_type == "KeyboardInterrupt":
            raise KeyboardInterrupt(msg)
        if err_type == "ValueError":
            raise ValueError(msg)
        if err_type == "NameError":
            raise NameError(msg)
        raise RuntimeError(msg)
    return payload.get("result") if isinstance(payload, dict) else payload


def move(direction):
    """Move your AI Farmer one tile (North, East, South, West). Wraps around edges."""
    return _api("move", direction)


def chop():
    """Chop a mature Tree (+3 Wood) or Bush (+1 Wood). Forest trees regrow from stumps."""
    return _api("chop")


def fetch_water():
    """Scoop Water from the East River when on or beside Grounds.Water."""
    return _api("fetch_water")


def water():
    """Pour 1 Water onto the current tile to speed up crop growth."""
    return _api("water")


def harvest():
    """Harvest the ripe crop into your basket (or chop a Tree/Bush)."""
    return _api("harvest")


def till():
    """Toggle Grassland <-> plowed Soil on farmland tiles."""
    return _api("till")


def plow():
    """Turn the current grassy farm block into soil."""
    return _api("plow")


def plant(entity):
    """Plant Wheat, Bush, Tree, Carrot, Pumpkin, or Sunflower."""
    return _api("plant", entity)


def buy_seed(entity, count=1):
    """Buy seeds from the Village Merchant using Coins. Returns True if successful."""
    return _api("buy_seed", entity, count)


def sell(item, count=1):
    """Sell crops, Wood, or Power to the Village Merchant. Returns Coins earned."""
    return _api("sell", item, count)


def sell_all():
    """Sell all Wheat, Carrots, and Pumpkins in your basket. Returns Coins earned."""
    return _api("sell_all")


def use_item(item):
    """Use an item from inventory (e.g. Items.Water)."""
    return _api("use_item", item)


def upgrade_camp():
    """Upgrade the homestead Camp landmark at (0, 0) if you have enough Wood, Coins, and Water."""
    return _api("upgrade_camp")


def can_harvest():
    """Return True if the crop or tree on the current tile is fully grown."""
    return _api("can_harvest")


def is_near_water():
    """Return True if hovering on or adjacent to the East River."""
    return _api("is_near_water")


def get_ground_type():
    """Return Camp, Market, Forest, Water, Grassland, or Soil."""
    return _api("get_ground_type")


def get_entity_type():
    """Return the Entities.* name on the current tile, or None."""
    return _api("get_entity_type")


def get_pos_x():
    """Return X coordinate (0 = west edge)."""
    return _api("get_pos_x")


def get_pos_y():
    """Return Y coordinate (0 = south edge)."""
    return _api("get_pos_y")


def get_world_size():
    """Return width/height N of the N×N homestead grid."""
    return _api("get_world_size")


def get_camp_level():
    """Return current Camp level (1 = Tent, 2 = Cabin, 3 = Farmhouse, 4 = Estate)."""
    return _api("get_camp_level")


def num_items(item):
    """Return how many of the given Items.* resource you currently hold (Items.Food sums crops)."""
    return _api("num_items", item)


def num_seeds(entity):
    """Return how many seeds of Entities.* you currently own."""
    return _api("num_seeds", entity)


def get_price(item):
    """Return how many Coins the Merchant pays for 1 of item."""
    return _api("get_price", item)


def get_seed_price(entity):
    """Return how many Coins 1 seed of entity costs at the Market."""
    return _api("get_seed_price", entity)


def get_water():
    """Return moisture level (0.0 to 1.0) of the current tile."""
    return _api("get_water")


def measure():
    """Return sunflower petal count (7-15), or mega-pumpkin size, or None."""
    return _api("measure")


def get_time():
    """Return elapsed simulation seconds."""
    return _api("get_time")


def do_a_flip():
    """Perform a celebratory 360° flip!"""
    return _api("do_a_flip")


def say(text):
    """Display a speech bubble above your AI Farmer."""
    return _api("say", str(text))


def clear():
    """Reset the valley back to fresh trees, wheat, market, and river. Keeps inventory & seeds."""
    return _api("clear")


class _StreamForwarder:
    def __init__(self, stream_name):
        self.stream_name = stream_name
        self._buf = ""

    def write(self, text):
        if not text:
            return 0
        self._buf += str(text)
        while "\n" in self._buf:
            line, self._buf = self._buf.split("\n", 1)
            _pyfarm_emit_io(self.stream_name, line)
        return len(text)

    def flush(self):
        if self._buf:
            _pyfarm_emit_io(self.stream_name, self._buf)
            self._buf = ""


def _trace_fn(frame, event, arg):
    global _trace_counter
    if event == "line":
        _trace_counter += 1
        if _batch_mode and _trace_counter > _TRACE_MAX_STEPS:
            raise RuntimeError(
                "Loop guard reached in compatibility mode (250,000 steps). "
                "Finite loops run smoothly here, or use a cross-origin isolated browser for live infinite loops."
            )
        if _trace_counter % _TRACE_CHECK_INTERVAL == 0:
            if _pyfarm_should_stop():
                raise KeyboardInterrupt("Stopped by user")
    return _trace_fn


def _make_builtins_namespace():
    return {
        "North": North,
        "East": East,
        "South": South,
        "West": West,
        "Grounds": Grounds,
        "Entities": Entities,
        "Items": Items,
        "move": move,
        "chop": chop,
        "fetch_water": fetch_water,
        "water": water,
        "harvest": harvest,
        "till": till,
        "plow": plow,
        "plant": plant,
        "buy_seed": buy_seed,
        "sell": sell,
        "sell_all": sell_all,
        "use_item": use_item,
        "upgrade_camp": upgrade_camp,
        "can_harvest": can_harvest,
        "is_near_water": is_near_water,
        "get_ground_type": get_ground_type,
        "get_entity_type": get_entity_type,
        "get_pos_x": get_pos_x,
        "get_pos_y": get_pos_y,
        "get_world_size": get_world_size,
        "get_camp_level": get_camp_level,
        "num_items": num_items,
        "num_seeds": num_seeds,
        "get_price": get_price,
        "get_seed_price": get_seed_price,
        "get_water": get_water,
        "measure": measure,
        "get_time": get_time,
        "do_a_flip": do_a_flip,
        "say": say,
        "clear": clear,
    }


def _inspect_user_globals(user_globals, injected_keys):
    """Inspect real CPython variables and types created by user code."""
    types_count = {
        "str": 0,
        "int": 0,
        "float": 0,
        "bool": 0,
        "list": 0,
        "dict": 0,
        "tuple": 0,
        "function": 0,
    }
    var_count = 0
    func_count = 0
    names = []
    max_number = None
    max_list_len = 0
    max_dict_len = 0
    primitives = {}

    for key, val in user_globals.items():
        if key.startswith("__") or key in injected_keys:
            continue
        names.append(key)
        # CRITICAL: check bool BEFORE int because bool subclasses int in Python!
        t = type(val)
        if t is bool:
            types_count["bool"] += 1
            var_count += 1
            if len(primitives) < 25:
                primitives[key] = val
        elif t is int:
            types_count["int"] += 1
            var_count += 1
            if max_number is None or val > max_number:
                max_number = val
            if len(primitives) < 25:
                primitives[key] = val
        elif t is float:
            types_count["float"] += 1
            var_count += 1
            if math.isfinite(val):
                if max_number is None or val > max_number:
                    max_number = val
                if len(primitives) < 25:
                    primitives[key] = val
        elif t is str:
            types_count["str"] += 1
            var_count += 1
            if len(primitives) < 25:
                primitives[key] = val[:80]
        elif t is list:
            types_count["list"] += 1
            var_count += 1
            if len(val) > max_list_len:
                max_list_len = len(val)
        elif t is dict:
            types_count["dict"] += 1
            var_count += 1
            if len(val) > max_dict_len:
                max_dict_len = len(val)
        elif t is tuple:
            types_count["tuple"] += 1
            var_count += 1
        elif callable(val):
            if getattr(val, "__module__", None) in (None, "__main__") or hasattr(val, "__code__"):
                types_count["function"] += 1
                func_count += 1
        else:
            var_count += 1

    return {
        "varCount": var_count,
        "funcCount": func_count,
        "types": types_count,
        "names": names[:40],
        "maxNumber": max_number,
        "maxListLen": max_list_len,
        "maxDictLen": max_dict_len,
        "primitives": primitives,
    }


def _extract_error_location(exc):
    if isinstance(exc, SyntaxError):
        fname = os.path.basename(exc.filename) if exc.filename else "main.py"
        return fname, exc.lineno or 1
    tb = exc.__traceback__
    last_user_file = "main.py"
    last_user_line = 1
    while tb is not None:
        base = os.path.basename(tb.tb_frame.f_code.co_filename)
        if base in _USER_FILENAMES:
            last_user_file = base
            last_user_line = tb.tb_lineno
        tb = tb.tb_next
    return last_user_file, last_user_line


def run_user_code(files_json, entry_file="main.py", batch_mode=False):
    global _trace_counter
    _trace_counter = 0
    _configure_mode(batch_mode)

    files = json.loads(files_json)
    work_dir = os.getcwd()
    if work_dir not in sys.path:
        sys.path.insert(0, work_dir)

    for fname, content in files.items():
        if fname != entry_file and fname.endswith(".py"):
            path = os.path.join(work_dir, fname)
            with open(path, "w", encoding="utf-8") as f:
                f.write(content)
            mod_name = os.path.splitext(fname)[0]
            sys.modules.pop(mod_name, None)

    importlib.invalidate_caches()

    import builtins

    injected = _make_builtins_namespace()
    injected_keys = set(injected.keys())
    saved_builtins = {}
    for k, v in injected.items():
        if hasattr(builtins, k):
            saved_builtins[k] = getattr(builtins, k)
        setattr(builtins, k, v)

    old_stdout, old_stderr = sys.stdout, sys.stderr
    sys.stdout = _StreamForwarder("stdout")
    sys.stderr = _StreamForwarder("stderr")

    user_globals = {"__name__": "__main__", "__file__": entry_file}
    user_globals.update(injected)

    result = {"ok": True, "stopped": False, "error": None, "meta": None}

    try:
        source = files.get(entry_file, "")
        code_obj = compile(source, entry_file, "exec")
        sys.settrace(_trace_fn)
        exec(code_obj, user_globals)
    except KeyboardInterrupt:
        result = {"ok": True, "stopped": True, "error": None, "meta": None}
    except Exception as exc:
        err_file, err_line = _extract_error_location(exc)
        tb_text = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
        result = {
            "ok": False,
            "stopped": False,
            "error": {
                "type": type(exc).__name__,
                "message": str(exc),
                "file": err_file,
                "line": err_line,
                "traceback": tb_text,
            },
            "meta": None,
        }
    finally:
        sys.settrace(None)
        try:
            sys.stdout.flush()
            sys.stderr.flush()
        except Exception:
            pass
        sys.stdout = old_stdout
        sys.stderr = old_stderr
        try:
            result["meta"] = _inspect_user_globals(user_globals, injected_keys)
        except Exception:
            pass
        for k in injected:
            if k in saved_builtins:
                setattr(builtins, k, saved_builtins[k])
            else:
                try:
                    delattr(builtins, k)
                except AttributeError:
                    pass

    return json.dumps(result)
