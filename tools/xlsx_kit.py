"""Shared building blocks for the College Suggester Excel templates.

Column definition tuple used by every template:
    (header, required, width, how_to_fill, example, used_for, rule)
rule is one of:
    ("list", formula, strict)            dropdown; strict=False lets users type other values after a warning
    ("whole" | "decimal", min, max)      number range (optional 4th item "warning" = allow override)
    ("date",)                            real date, shown as DD-MM-YYYY
    None                                 free text
Row 1 = headers, row 2 = grey example row, data from row 3.
"""
from datetime import date

from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

BRAND = "1A56DB"
REQ_FILL = PatternFill("solid", fgColor="F59E0B")
OPT_FILL = PatternFill("solid", fgColor="DBEAFE")
EX_FILL = PatternFill("solid", fgColor="EEEEEE")
PREFILL_FILL = PatternFill("solid", fgColor="FEF9C3")
BRAND_FILL = PatternFill("solid", fgColor=BRAND)
TITLE_FONT = Font(bold=True, size=16, color=BRAND)
H_FONT = Font(bold=True, color="111827")
EX_FONT = Font(italic=True, color="6B7280")
WHITE_BOLD = Font(bold=True, color="FFFFFF")
THIN = Side(style="thin", color="D1D5DB")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical="top")
FIRST_DATA_ROW = 3


class Lists:
    """Dropdown source lists, written to a locked 'Lists' sheet."""

    def __init__(self, lists):
        self.lists = lists
        self.col = {name: get_column_letter(i + 1) for i, name in enumerate(lists)}

    def ref(self, name):
        col = self.col[name]
        return f"=Lists!${col}$2:${col}${len(self.lists[name]) + 1}"

    def build_sheet(self, wb):
        ws = wb.create_sheet("Lists")
        for name, values in self.lists.items():
            col = self.col[name]
            head = ws[f"{col}1"]
            head.value, head.font, head.fill = name, WHITE_BOLD, BRAND_FILL
            for i, v in enumerate(values, start=2):
                ws[f"{col}{i}"] = v
            ws.column_dimensions[col].width = max(16, max(len(v) for v in values) + 2)
        ws.protection.sheet = True  # prevents accidental edits (no password)
        return ws


def add_validation(ws, col_letter, rule, max_row):
    rng = f"{col_letter}{FIRST_DATA_ROW}:{col_letter}{max_row}"
    kind = rule[0]
    if kind == "list":
        dv = DataValidation(type="list", formula1=rule[1], allow_blank=True)
        dv.errorStyle = "stop" if rule[2] else "warning"
        dv.error = "Please choose a value from the dropdown." if rule[2] else \
            "This value is not in the list. Click Yes to keep it anyway."
    elif kind in ("whole", "decimal"):
        dv = DataValidation(type=kind, operator="between", formula1=str(rule[1]), formula2=str(rule[2]),
                            allow_blank=True)
        dv.error = f"Please enter a number between {rule[1]} and {rule[2]} (numbers only, no text)."
        if len(rule) > 3 and rule[3] == "warning":
            dv.errorStyle = "warning"
            dv.error += " Click Yes to keep it anyway."
    elif kind == "date":
        dv = DataValidation(type="date", operator="greaterThan", formula1="36526", allow_blank=True)  # > 01-01-2000
        dv.error = "Please enter a valid date (DD-MM-YYYY)."
    else:
        return
    dv.errorTitle = "Check this value"
    dv.showErrorMessage = True
    ws.add_data_validation(dv)
    dv.add(rng)


def build_data_sheet(wb, title, cols, max_row, prefill=(), number_formats=None):
    """Header row + grey example row + prepared data rows (+ optional yellow pre-filled rows)."""
    number_formats = number_formats or {}
    ws = wb.create_sheet(title)
    for i, (header, required, width, how, example, used_for, rule) in enumerate(cols, start=1):
        letter = get_column_letter(i)
        cell = ws.cell(row=1, column=i, value=f"{header} *" if required else header)
        cell.fill = REQ_FILL if required else OPT_FILL
        cell.font = H_FONT
        cell.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
        cell.border = BORDER
        note = Comment(f"{'REQUIRED' if required else 'Optional'}\n{how}\n\nUsed for: {used_for}", "College Suggester")
        note.width, note.height = 260, 140
        cell.comment = note
        ws.column_dimensions[letter].width = width

        fmt = "DD-MM-YYYY" if rule and rule[0] == "date" else number_formats.get(header)
        ex = ws.cell(row=2, column=i, value=example)
        ex.fill, ex.font, ex.alignment, ex.border = EX_FILL, EX_FONT, WRAP, BORDER
        if isinstance(example, date):
            ex.number_format = "DD-MM-YYYY"
        elif fmt:
            ex.number_format = fmt

        for r in range(FIRST_DATA_ROW, max_row + 1):
            c = ws.cell(row=r, column=i)
            c.alignment = WRAP
            if fmt:
                c.number_format = fmt
        if rule:
            add_validation(ws, letter, rule, max_row)

    headers = [c[0] for c in cols]
    for r, values in enumerate(prefill, start=FIRST_DATA_ROW):
        for key, value in values.items():
            ws.cell(row=r, column=headers.index(key) + 1, value=value)
        for i in range(1, len(cols) + 1):
            ws.cell(row=r, column=i).fill = PREFILL_FILL
            ws.cell(row=r, column=i).border = BORDER
    ws.row_dimensions[1].height = 48
    ws.freeze_panes = "B3"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(cols))}{max_row}"
    return ws


_LINE_STYLES = {
    "req": (REQ_FILL, H_FONT),
    "opt": (OPT_FILL, H_FONT),
    "ex": (EX_FILL, EX_FONT),
    "pre": (PREFILL_FILL, H_FONT),
}


def build_readme(wb, lines, title="Read Me"):
    """lines = [(kind, text)], kind in title | sub | h | p | req | opt | ex | pre. Uses the workbook's first sheet."""
    ws = wb.active
    ws.title = title
    ws.column_dimensions["A"].width = 4
    ws.column_dimensions["B"].width = 110
    row = 2
    for kind, text in lines:
        if kind == "h":
            row += 1  # blank line before each heading
        c = ws.cell(row=row, column=2, value=text)
        c.alignment = Alignment(wrap_text=True, vertical="top")
        if kind == "title":
            c.font = TITLE_FONT
            ws.row_dimensions[row].height = 26
        elif kind == "sub":
            c.font = Font(italic=True, color="6B7280")
        elif kind == "h":
            c.font = Font(bold=True, size=12, color=BRAND)
        elif kind in _LINE_STYLES:
            c.fill, c.font = _LINE_STYLES[kind]
        if len(text) > 110:
            ws.row_dimensions[row].height = 15 * (len(text) // 105 + 1)
        row += 1
    ws.sheet_view.showGridLines = False
    ws.sheet_properties.tabColor = BRAND
    return ws


def build_field_guide(wb, sheets):
    """sheets = [(sheet_name, cols, description)] -> one row per column explaining it."""
    ws = wb.create_sheet("Field Guide")
    heads = ["Sheet", "Column", "Required?", "How to fill", "Example", "Used on the website for"]
    widths = [18, 36, 11, 60, 38, 46]
    for i, (h, w) in enumerate(zip(heads, widths), start=1):
        c = ws.cell(row=1, column=i, value=h)
        c.font, c.fill, c.border = WHITE_BOLD, BRAND_FILL, BORDER
        ws.column_dimensions[get_column_letter(i)].width = w
    r = 2
    for sheet_name, cols, _ in sheets:
        for header, required, _w, how, example, used_for, _rule in cols:
            ex = example.strftime("%d-%m-%Y") if isinstance(example, date) else example
            values = [sheet_name, header, "Yes" if required else "No", how, ex, used_for]
            for i, v in enumerate(values, start=1):
                c = ws.cell(row=r, column=i, value=v)
                c.alignment, c.border = WRAP, BORDER
                if i == 3 and required:
                    c.fill = REQ_FILL
            r += 1
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:F{r - 1}"
    return ws
