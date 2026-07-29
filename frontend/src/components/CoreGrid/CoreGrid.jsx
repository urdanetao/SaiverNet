import React, {
    useCallback,
    forwardRef,
    useEffect,
    useImperativeHandle,
    useMemo,
    useRef,
    useState,
} from 'react';
import { BiChevronDown, BiChevronUp, BiEdit, BiTrash } from 'react-icons/bi';
import { GRID_COLOR_MAP } from '../../util/constants';

const PLACEHOLDER_PREFIX = 'coregrid-placeholder';

const coreGridStyles = {
    root: {
        border: '1px solid #d7dce6',
        borderRadius: '8px',
        background: '#fff',
        boxShadow: '0 6px 18px rgba(15, 24, 44, 0.05)',
        padding: '8px 12px 12px',
        display: 'inline-flex',
        flexDirection: 'column',
        gap: '6px',
        width: 'fit-content',
        alignSelf: 'flex-start',
    },
    rootDisabled: {
        opacity: 0.7,
    },
    label: {
        fontSize: '15px',
        fontWeight: 600,
        color: '#1976d2',
        letterSpacing: '0.4px',
        padding: '2px 0 4px',
    },
    table: {
        border: '1px solid #e1e6f0',
        borderRadius: '6px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        background: '#fff',
        width: 'fit-content',
        alignSelf: 'flex-start',
    },
    tableFocusWithin: {
        boxShadow: '0 0 0 2px rgba(25, 118, 210, 0.08)',
    },
    headerRow: {
        display: 'flex',
        background: 'linear-gradient(90deg, #f5f7fb, #edf1fa)',
        borderBottom: '1px solid #dfe4ed',
    },
    headerCell: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        padding: '10px 12px',
        fontSize: '13px',
        fontWeight: 600,
        textTransform: 'uppercase',
        color: '#3a3f51',
        borderRight: '1px solid #e2e6ef',
        transition: 'color 0.15s ease, background 0.15s ease',
        userSelect: 'none',
        minWidth: 0,
    },
    headerCellLast: {
        borderRight: 'none',
    },
    headerCellSortable: {
        cursor: 'pointer',
    },
    headerCellSortableHover: {
        color: '#1976d2',
    },
    headerCellDisabled: {
        color: '#b0b8c2',
    },
    headerCellSorted: {
        color: '#1976d2',
    },
    sortIcons: {
        display: 'flex',
        flexDirection: 'column',
        lineHeight: 0.8,
        fontSize: '14px',
        color: '#a0a8b8',
    },
    sortIconActive: {
        color: '#1976d2',
    },
    body: {
        '--coregrid-row-height': '42px',
        maxHeight: 'calc(var(--coregrid-row-height) * var(--coregrid-visible-rows, 5))',
        overflowY: 'auto',
        background: '#fff',
        scrollbarWidth: 'thin',
        scrollbarColor: '#c6cfde transparent',
        width: 'fit-content',
    },
    row: {
        display: 'flex',
        minHeight: 'var(--coregrid-row-height)',
        borderBottom: '1px solid #f0f2f7',
        transition: 'background 0.15s ease',
        width: 'fit-content',
    },
    rowSelectable: {
        cursor: 'pointer',
    },
    rowLast: {
        borderBottom: 'none',
    },
    rowHover: {
        background: '#f8fbff',
    },
    rowSelected: {
        background: '#e8f1ff',
    },
    rowPlaceholderCellValue: {
        color: '#c6cbd7',
    },
    cell: {
        flex: '1 1 0',
        display: 'flex',
        alignItems: 'center',
        padding: '0 12px',
        fontSize: '14px',
        color: '#2c2f36',
        borderRight: '1px solid #f0f2f7',
        position: 'relative',
        transition: 'background 0.15s ease, box-shadow 0.15s ease',
        minWidth: 0,
        overflow: 'hidden',
    },
    cellRowSelectable: {
        cursor: 'pointer',
    },
    cellLast: {
        borderRight: 'none',
    },
    cellEditable: {
        cursor: 'pointer',
    },
    cellDisabled: {
        background: '#f7f7f7',
        color: '#9aa1af',
    },
    cellSelected: {
        background: '#f4f8ff',
        boxShadow: 'inset 0 0 0 2px #1976d2',
    },
    cellRowSelected: {
        background: '#e8f1ff',
    },
    cellEditing: {
        background: '#fffbe6',
        boxShadow: 'inset 0 0 0 2px #ffb74d',
    },
    cellAction: {
        justifyContent: 'center',
        padding: '0 8px',
    },
    cellValue: {
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        minHeight: '22px',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
    },
    cellValueAction: {
        justifyContent: 'center',
        textAlign: 'center',
        overflow: 'visible',
    },
    placeholderValue: {
        width: '100%',
        height: '16px',
        borderRadius: '3px',
        background: 'linear-gradient(90deg, #f5f7fb, #ebeff7)',
    },
    editor: {
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        height: '100%',
    },
    editorInput: {
        flex: 1,
        border: 'none',
        borderRadius: 0,
        padding: 0,
        fontSize: '14px',
        fontFamily: 'inherit',
        background: 'transparent',
        color: '#2c2f36',
        height: '100%',
        outline: 'none',
        boxShadow: 'none',
    },
    editorClear: {
        border: 'none',
        background: 'transparent',
        color: '#8a93a8',
        width: '20px',
        height: '20px',
        borderRadius: '4px',
        cursor: 'pointer',
        lineHeight: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    editorClearHover: {
        background: 'rgba(25, 118, 210, 0.08)',
        color: '#1976d2',
    },
    checkbox: {
        width: '18px',
        height: '18px',
        border: '2px solid #b5bfd5',
        borderRadius: '4px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#fff',
        transition: 'all 0.15s ease',
    },
    checkboxChecked: {
        background: '#1976d2',
        borderColor: '#1976d2',
    },
    checkboxIndicator: {
        width: '8px',
        height: '8px',
        borderRadius: '2px',
        background: '#fff',
        opacity: 0,
        transition: 'opacity 0.15s ease',
    },
    checkboxIndicatorChecked: {
        opacity: 1,
    },
    editorCheckbox: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        cursor: 'pointer',
        userSelect: 'none',
    },
    editorCheckboxInput: {
        display: 'none',
    },
    contextMenu: {
        position: 'fixed',
        minWidth: '164px',
        backgroundColor: '#fff',
        border: '1px solid #dfe4ed',
        borderRadius: '8px',
        boxShadow: '0 10px 24px rgba(15, 24, 44, 0.18)',
        zIndex: 1200,
        padding: '6px',
    },
    contextMenuAction: {
        width: '100%',
        border: 'none',
        backgroundColor: 'transparent',
        padding: '8px 10px',
        borderRadius: '6px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: '8px',
        color: '#2c2f36',
        fontSize: '13px',
        fontWeight: 500,
        cursor: 'pointer',
        transition: 'background-color 0.12s ease, color 0.12s ease',
    },
    contextMenuActionHover: {
        backgroundColor: '#f3f7ff',
        color: '#1976d2',
    },
    actionButton: {
        width: '28px',
        height: '28px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: 'none',
        borderRadius: '6px',
        background: 'transparent',
        cursor: 'pointer',
        transition: 'background-color 0.12s ease, transform 0.12s ease',
        padding: 0,
    },
    actionButtonDisabled: {
        cursor: 'not-allowed',
        opacity: 0.55,
    },
    actionIconWrap: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 0,
        fontSize: '16px',
    },
};

const formatNumberValue = (value, decimals = 2) => {
    if (value === undefined || value === null || value === '') return '';
    if (value === '-' || value === '.' || value === '-.') return value;
    const [intPartRaw, decPartRaw = ''] = value.toString().split('.');
    const intPart = intPartRaw.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const decPart = decimals > 0 ? decPartRaw.padEnd(decimals, '0').slice(0, decimals) : '';
    return decimals > 0 ? `${intPart}.${decPart}` : intPart;
};

const cleanNumberInput = (value = '', decimals = 2) => {
    if (value === undefined || value === null) return '';
    let cleaned = String(value).replace(/,/g, '').replace(/[^\d.-]/g, '');
    cleaned = cleaned.replace(/(?!^)-/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) cleaned = parts[0] + '.' + parts.slice(1).join('');
    if (decimals >= 0 && cleaned.includes('.')) {
        const [intPart, decPart] = cleaned.split('.');
        cleaned = `${intPart}.${decPart.slice(0, decimals)}`;
    }
    return cleaned;
};

const normalizeNumberForCommit = (value = '', decimals = 2) => {
    let cleaned = cleanNumberInput(value, decimals);
    if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') {
        cleaned = '0' + (decimals > 0 ? '.' + '0'.repeat(decimals) : '');
    } else if (cleaned.startsWith('.') || cleaned.startsWith('-.')) {
        const negative = cleaned.startsWith('-');
        const digits = cleaned.replace('-', '');
        cleaned = `${negative ? '-' : ''}0${digits}`;
    }
    if (!cleaned.includes('.') && decimals > 0) {
        cleaned = `${cleaned}.${'0'.repeat(decimals)}`;
    } else if (decimals === 0 && cleaned.includes('.')) {
        cleaned = cleaned.split('.')[0];
    } else if (decimals > 0 && cleaned.includes('.')) {
        const [intPart, decPart] = cleaned.split('.');
        cleaned = `${intPart}.${decPart.padEnd(decimals, '0').slice(0, decimals)}`;
    }
    return cleaned;
};

const formatDateForDisplay = (value) => {
    if (!value) return '';
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
    const [year, month, day] = value.split('-');
    return `${day}/${month}/${year}`;
};

const toIsoDateValue = (value) => {
    if (!value) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return '';
    const [day, month, year] = value.split('/');
    const isoCandidate = `${year}-${month}-${day}`;
    const parsed = new Date(`${isoCandidate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return '';
    const validMonth = (parsed.getMonth() + 1).toString().padStart(2, '0');
    const validDay = parsed.getDate().toString().padStart(2, '0');
    if (validMonth !== month || validDay !== day) return '';
    return isoCandidate;
};

const normalizeWidth = (width, fallback = 'auto') => {
    if (typeof width === 'number') return `${width}px`;
    if (typeof width === 'string' && width.trim().length > 0) return width;
    return fallback;
};

const normalizeAlign = (align, type = 'string') => {
    if (align === 'left' || align === 'center' || align === 'right') return align;
    if (type === 'action') return 'center';
    return type === 'number' ? 'right' : 'left';
};

const GRID_COLOR_VALUES = new Set(Object.values(GRID_COLOR_MAP));

const resolveGridColumnColor = (color) => {
    if (typeof color !== 'string') return undefined;
    const normalizedColor = color.trim();
    if (!normalizedColor) return undefined;
    if (GRID_COLOR_MAP[normalizedColor]) return GRID_COLOR_MAP[normalizedColor];
    if (GRID_COLOR_VALUES.has(normalizedColor)) return normalizedColor;
    return undefined;
};

const resolveActionColor = (color) => {
    if (typeof color !== 'string') return '#1976d2';
    const normalizedColor = color.trim();
    if (!normalizedColor) return '#1976d2';
    if (GRID_COLOR_MAP[normalizedColor]) return GRID_COLOR_MAP[normalizedColor];
    if (GRID_COLOR_VALUES.has(normalizedColor)) return normalizedColor;
    return normalizedColor;
};

const alignToJustifyContent = (align) => {
    if (align === 'right') return 'flex-end';
    if (align === 'center') return 'center';
    return 'flex-start';
};

const sanitizeColumns = (columns = []) =>
    columns.map((column, index) => {
        const type = column.type || 'string';
        const isActionColumn = type === 'action' || type === 'toggle';
        const actionDisabledRule = isActionColumn ? column.disabled : undefined;
        const actionColorRule = isActionColumn && typeof column.color === 'function'
            ? column.color
            : undefined;
        const resolvedDisabled = isActionColumn
            ? (typeof actionDisabledRule === 'boolean' ? actionDisabledRule : false)
            : Boolean(column.disabled);
        const decimals = typeof column.decimals === 'number' ? column.decimals : 2;
        const align = normalizeAlign(column.align, type);
        const color = isActionColumn ? undefined : resolveGridColumnColor(column.color);
        const actionColor = isActionColumn
            ? (actionColorRule ? undefined : resolveActionColor(column.color))
            : undefined;
        return {
            ...column,
            fieldName: column.fieldName || `field_${index}`,
            label: column.label || column.fieldName || `Col ${index + 1}`,
            type,
            align,
            color,
            actionColor,
            width: normalizeWidth(column.width),
            sortable: isActionColumn ? false : Boolean(column.sortable),
            editable: isActionColumn ? false : Boolean(column.editable),
            disabled: resolvedDisabled,
            hidden: Boolean(column.hidden),
            entryMode: column.entryMode,
            actionIcon: isActionColumn ? column.icon : undefined,
            actionMountTarget: isActionColumn ? column.onClick : undefined,
            actionDisabledRule: isActionColumn ? actionDisabledRule : undefined,
            actionColorRule: isActionColumn ? actionColorRule : undefined,
            decimals: type === 'number' ? decimals : undefined,
        };
    });

const createEmptyRow = (columns = []) =>
    columns.reduce((acc, column) => {
        if (!column.fieldName) return acc;
        if (column.type === 'boolean') {
            acc[column.fieldName] = false;
        } else if (column.type === 'toggle') {
            acc[column.fieldName] = '0';
        } else {
            acc[column.fieldName] = '';
        }
        return acc;
    }, {});

const stripMetaFromRow = (row) => {
    if (!row) return null;
    const { __rowId, ...rest } = row;
    return rest;
};

const compareByType = (a, b, type) => {
    if (type === 'number') {
        const numA = parseFloat(a || 0);
        const numB = parseFloat(b || 0);
        return numA - numB;
    }
    if (type === 'date') {
        const timeA = a ? Date.parse(a) || 0 : 0;
        const timeB = b ? Date.parse(b) || 0 : 0;
        return timeA - timeB;
    }
    if (type === 'boolean') {
        const boolA = a ? 1 : 0;
        const boolB = b ? 1 : 0;
        return boolA - boolB;
    }
    if (type === 'toggle') {
        const tA = a === '1' ? 1 : 0;
        const tB = b === '1' ? 1 : 0;
        return tA - tB;
    }
    const strA = (a ?? '').toString().toUpperCase();
    const strB = (b ?? '').toString().toUpperCase();
    if (strA < strB) return -1;
    if (strA > strB) return 1;
    return 0;
};

const CoreGrid = forwardRef(({
    label = '',
    columns = [],
    data = [],
    rowDisplayCount = 5,
    selectionMode = 'row',
    disabled = false,
    editEnabled = true,
    deleteEnabled = true,
    onRowEdit,
    onRowDelete,
    onRowClick,
    onCellCommit,
}, ref) => {
    const normalizedColumns = useMemo(() => sanitizeColumns(columns), [columns]);
    const visibleColumns = useMemo(() => normalizedColumns.filter((col) => !col.hidden), [normalizedColumns]);
    const columnDimensions = useMemo(() => (
        visibleColumns.reduce((acc, column) => {
            const hasFixedWidth = column.width && column.width !== 'auto';
            acc[column.fieldName] = hasFixedWidth
                ? {
                    width: column.width,
                    minWidth: column.width,
                    maxWidth: column.width,
                    flex: '0 0 auto',
                }
                : {
                    width: 'auto',
                    flex: '0 0 auto',
                };
            return acc;
        }, {})
    ), [visibleColumns]);
    const firstEnabledColumnKey = useMemo(() => {
        const column = visibleColumns.find((col) => !col.disabled);
        return column ? column.fieldName : null;
    }, [visibleColumns]);
    const enabledColumns = useMemo(() => visibleColumns.filter((col) => !col.disabled), [visibleColumns]);
    const selectionModeResolved = selectionMode === 'cell' ? 'cell' : 'row';
    const rowIdCounter = useRef(0);
    const containerRef = useRef(null);
    const bodyRef = useRef(null);
    const buildRowsWithRuntimeIds = useCallback((rows = []) => {
        let nextRowIndex = 0;
        return (Array.isArray(rows) ? rows : []).map((row) => ({
            ...row,
            __rowId: `coregrid-row-${nextRowIndex++}`,
        }));
    }, []);
    const [gridData, setGridData] = useState(() => buildRowsWithRuntimeIds(data));
    const [sortConfig, setSortConfig] = useState({ field: null, direction: null });
    const [selectedRowKey, setSelectedRowKey] = useState(null);
    const [selectedColumnKey, setSelectedColumnKey] = useState(() => firstEnabledColumnKey);
    const [editingState, setEditingState] = useState(null);
    const [isGridFocused, setIsGridFocused] = useState(false);
    const [hoveredHeaderKey, setHoveredHeaderKey] = useState(null);
    const [hoveredRowKey, setHoveredRowKey] = useState(null);
    const [contextMenuState, setContextMenuState] = useState(null);
    const [isEditOptionHovered, setIsEditOptionHovered] = useState(false);
    const [isDeleteOptionHovered, setIsDeleteOptionHovered] = useState(false);
    const [mountedActionState, setMountedActionState] = useState(null);

    useEffect(() => {
        const nextGridData = buildRowsWithRuntimeIds(data);
        rowIdCounter.current = nextGridData.length;
        setGridData(nextGridData);
        setSortConfig({ field: null, direction: null });
        setSelectedRowKey(null);
        setSelectedColumnKey(firstEnabledColumnKey);
        setEditingState(null);
        setContextMenuState(null);
        setIsEditOptionHovered(false);
        setMountedActionState(null);
    }, [data, normalizedColumns, firstEnabledColumnKey, buildRowsWithRuntimeIds]);

    useEffect(() => {
        if (!contextMenuState) {
            return;
        }

        const closeMenu = () => {
            setContextMenuState(null);
            setIsEditOptionHovered(false);
            setIsDeleteOptionHovered(false);
        };

        const handleEscape = (event) => {
            if (event.key === 'Escape') {
                closeMenu();
            }
        };

        window.addEventListener('click', closeMenu);
        window.addEventListener('resize', closeMenu);
        window.addEventListener('scroll', closeMenu, true);
        window.addEventListener('keydown', handleEscape);

        return () => {
            window.removeEventListener('click', closeMenu);
            window.removeEventListener('resize', closeMenu);
            window.removeEventListener('scroll', closeMenu, true);
            window.removeEventListener('keydown', handleEscape);
        };
    }, [contextMenuState]);

    useEffect(() => {
        if (editEnabled || deleteEnabled) {
            return;
        }

        setContextMenuState(null);
        setIsEditOptionHovered(false);
        setIsDeleteOptionHovered(false);
    }, [editEnabled, deleteEnabled]);

    useEffect(() => {
        if (!enabledColumns.some((col) => col.fieldName === selectedColumnKey)) {
            setSelectedColumnKey(firstEnabledColumnKey);
        }
    }, [enabledColumns, selectedColumnKey, firstEnabledColumnKey]);

    useEffect(() => {
        if (!bodyRef.current || !selectedRowKey) return;
        const rowElement = bodyRef.current.querySelector(`[data-row-key="${selectedRowKey}"]`);
        if (!rowElement) return;
        const targetElement = selectionModeResolved === 'cell' && selectedColumnKey
            ? rowElement.querySelector(`[data-cell-key="${selectedColumnKey}"]`) || rowElement
            : rowElement;
        if (targetElement && targetElement.scrollIntoView) {
            targetElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    }, [selectedRowKey, selectedColumnKey, selectionModeResolved]);

    const sortedRows = useMemo(() => {
        if (!sortConfig.field || !sortConfig.direction) return gridData;
        const column = normalizedColumns.find((col) => col.fieldName === sortConfig.field);
        if (!column) return gridData;
        const sorted = [...gridData].sort((a, b) =>
            compareByType(a[column.fieldName], b[column.fieldName], column.type || 'string'));
        return sortConfig.direction === 'asc' ? sorted : sorted.reverse();
    }, [gridData, sortConfig, normalizedColumns]);

    // Compose the rows to render and pad with placeholder entries when data is shorter than rowDisplayCount.
    const displayRows = useMemo(() => {
        const effectiveCount = Math.max(rowDisplayCount, 0);
        const rows = sortedRows.map((row) => ({
            rowKey: row.__rowId,
            data: row,
            isPlaceholder: false,
        }));
        const placeholdersNeeded = Math.max(0, effectiveCount - rows.length);
        for (let i = 0; i < placeholdersNeeded; i += 1) {
            rows.push({
                rowKey: `${PLACEHOLDER_PREFIX}-${i}`,
                data: createEmptyRow(normalizedColumns),
                isPlaceholder: true,
            });
        }
        return rows;
    }, [sortedRows, rowDisplayCount, normalizedColumns]);

    const findRowByKey = useCallback((rowKey) => {
        return gridData.find((row) => row.__rowId === rowKey) || null;
    }, [gridData]);

    const focusContainer = () => {
        if (containerRef.current) {
            containerRef.current.focus();
        }
    };

    const updateRowValue = (rowKey, columnKey, nextValue) => {
        setGridData((prev) => prev.map((row) => {
            if (row.__rowId !== rowKey) return row;
            return { ...row, [columnKey]: nextValue };
        }));
    };

    const startEditing = (rowMeta, column) => {
        if (disabled || column.disabled || !column.editable) return;
        let targetRowKey = rowMeta.rowKey;
        let rowData = rowMeta.data;
        if (rowMeta.isPlaceholder) {
            const newRowBase = {
                ...createEmptyRow(normalizedColumns),
                __rowId: `coregrid-row-${rowIdCounter.current++}`,
            };
            setGridData((prev) => [...prev, newRowBase]);
            targetRowKey = newRowBase.__rowId;
            rowData = newRowBase;
            setSelectedRowKey(targetRowKey);
        }
        setSelectedColumnKey(column.fieldName);
        const cellValue = rowData ? rowData[column.fieldName] : '';
        const draftValue = (() => {
            if (column.type === 'date') return formatDateForDisplay(cellValue);
            if (column.type === 'boolean') return Boolean(cellValue);
            return cellValue ?? '';
        })();
        setEditingState({
            rowKey: targetRowKey,
            columnKey: column.fieldName,
            value: draftValue,
        });
    };

    const stopEditing = () => setEditingState(null);

    const moveSelectionToNextColumn = (rowKey = selectedRowKey) => {
        if (!rowKey || enabledColumns.length === 0) return;
        const startIndex = enabledColumns.findIndex((col) => col.fieldName === selectedColumnKey);
        const baseIndex = startIndex === -1 ? -1 : startIndex;
        const targetColumn = enabledColumns[(baseIndex + 1) % enabledColumns.length];
        if (!targetColumn) return;
        setSelectedRowKey(rowKey);
        setSelectedColumnKey(targetColumn.fieldName);
    };

    const moveRowSelection = (offset) => {
        if (!offset || displayRows.length === 0) return;
        const currentIndex = selectedRowKey ? displayRows.findIndex((row) => row.rowKey === selectedRowKey) : -1;
        let targetIndex;
        if (currentIndex === -1) {
            targetIndex = offset > 0 ? 0 : displayRows.length - 1;
        } else {
            targetIndex = currentIndex + offset;
            if (targetIndex < 0 || targetIndex >= displayRows.length) return;
        }
        const targetRow = displayRows[targetIndex];
        if (!targetRow) return;
        setSelectedRowKey(targetRow.rowKey);
        if (selectionModeResolved === 'cell') {
            const currentColumn = enabledColumns.find((col) => col.fieldName === selectedColumnKey);
            const nextColumnKey = currentColumn ? currentColumn.fieldName : firstEnabledColumnKey;
            setSelectedColumnKey(nextColumnKey || null);
        }
    };

    const moveColumnSelection = (offset) => {
        if (selectionModeResolved !== 'cell' || !offset) return;
        if (!selectedRowKey) return;
        if (!enabledColumns.length) return;
        const currentIndex = selectedColumnKey
            ? enabledColumns.findIndex((col) => col.fieldName === selectedColumnKey)
            : -1;
        let targetIndex;
        if (currentIndex === -1) {
            targetIndex = 0;
        } else {
            targetIndex = currentIndex + offset;
            if (targetIndex < 0 || targetIndex >= enabledColumns.length) return;
        }
        setSelectedColumnKey(enabledColumns[targetIndex].fieldName);
    };

    // Persist the draft value that is being edited and optionally jump to the next column (Enter behavior).
    const commitEditingValue = (rawValue, { advance = false } = {}) => {
        if (!editingState) return;
        const column = normalizedColumns.find((col) => col.fieldName === editingState.columnKey);
        if (!column) {
            stopEditing();
            return;
        }
        const valueToPersist = (() => {
            if (column.type === 'number') {
                return normalizeNumberForCommit(rawValue ?? editingState.value, column.decimals || 0);
            }
            if (column.type === 'date') {
                return toIsoDateValue(rawValue ?? editingState.value) || '';
            }
            if (column.type === 'boolean') {
                return Boolean(rawValue ?? editingState.value);
            }
            return rawValue ?? editingState.value ?? '';
        })();
        const currentRow = findRowByKey(editingState.rowKey);
        const previousValue = currentRow ? currentRow[column.fieldName] : undefined;
        updateRowValue(editingState.rowKey, column.fieldName, valueToPersist);
        if (typeof onCellCommit === 'function' && currentRow) {
            const rowWithChanges = { ...currentRow, [column.fieldName]: valueToPersist };
            Promise.resolve(onCellCommit({
                rowKey: editingState.rowKey,
                fieldName: column.fieldName,
                value: valueToPersist,
                previousValue,
                column,
                row: stripMetaFromRow(rowWithChanges),
            })).catch((error) => {
                console.error('CoreGrid onCellCommit error:', error);
            });
        }
        stopEditing();
        if (advance) moveSelectionToNextColumn(editingState.rowKey);
    };

    const handleToggle = (rowMeta, column) => {
        const currentValue = rowMeta.data[column.fieldName];
        const newValue = currentValue === '1' ? '0' : '1';
        const rowKey = rowMeta.rowKey;
        updateRowValue(rowKey, column.fieldName, newValue);
        if (typeof onCellCommit === 'function') {
            const currentRow = findRowByKey(rowKey);
            if (currentRow) {
                const rowWithChanges = { ...currentRow, [column.fieldName]: newValue };
                Promise.resolve(onCellCommit({
                    rowKey,
                    fieldName: column.fieldName,
                    value: newValue,
                    previousValue: currentValue,
                    column,
                    row: stripMetaFromRow(rowWithChanges),
                })).catch((error) => {
                    console.error('CoreGrid onToggle error:', error);
                });
            }
        }
    };

    const handleCellClick = (rowMeta, column) => {
        if (disabled) return;
        setSelectedRowKey(rowMeta.rowKey);
        if (!column.disabled) {
            setSelectedColumnKey(column.fieldName);
        }
        focusContainer();
        if (typeof onRowClick === 'function' && !rowMeta.isPlaceholder) {
            onRowClick(stripMetaFromRow(rowMeta.data));
        }
    };

    const openContextMenu = (event, rowMeta, column) => {
        const canEditFromMenu = editEnabled && typeof onRowEdit === 'function';
        const canDeleteFromMenu = deleteEnabled;
        if (disabled || rowMeta.isPlaceholder || (!canEditFromMenu && !canDeleteFromMenu)) {
            return;
        }

        event.preventDefault();
        setSelectedRowKey(rowMeta.rowKey);
        if (!column.disabled) {
            setSelectedColumnKey(column.fieldName);
        }
        focusContainer();

        const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 0;
        const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 0;
        const estimatedMenuWidth = 176;
        const optionCount = (canEditFromMenu ? 1 : 0) + (canDeleteFromMenu ? 1 : 0);
        const estimatedMenuHeight = optionCount > 1 ? 84 : 44;
        const maxLeft = Math.max(8, viewportWidth - estimatedMenuWidth - 8);
        const maxTop = Math.max(8, viewportHeight - estimatedMenuHeight - 8);

        setContextMenuState({
            x: Math.min(event.clientX, maxLeft),
            y: Math.min(event.clientY, maxTop),
            rowKey: rowMeta.rowKey,
            columnKey: column.fieldName,
        });
        setIsEditOptionHovered(false);
        setIsDeleteOptionHovered(false);
    };

    const requestEditRow = useCallback((rowKey) => {
        if (!editEnabled) return { status: false, reason: 'edit-disabled' };
        if (!rowKey) return { status: false, reason: 'no-selection' };

        const row = findRowByKey(rowKey);
        if (!row) return { status: false, reason: 'not-found' };

        const rowData = stripMetaFromRow(row);
        const rowIndex = gridData.findIndex((item) => item.__rowId === rowKey);

        if (typeof onRowEdit === 'function') {
            onRowEdit({
                row: rowData,
                rowIndex,
                rowKey,
            });
            return { status: true, row: rowData, rowIndex };
        }

        return { status: false, reason: 'no-handler', row: rowData, rowIndex };
    }, [editEnabled, findRowByKey, gridData, onRowEdit]);

    const requestDeleteRow = useCallback((rowKey) => {
        if (!deleteEnabled) return { status: false, reason: 'delete-disabled' };
        if (!rowKey) return { status: false, reason: 'no-selection' };

        const row = findRowByKey(rowKey);
        if (!row) return { status: false, reason: 'not-found' };

        const rowData = stripMetaFromRow(row);
        const rowIndex = gridData.findIndex((item) => item.__rowId === rowKey);

        if (typeof onRowDelete === 'function') {
            onRowDelete({
                row: rowData,
                rowIndex,
                rowKey,
            });
            return { status: true, row: rowData, rowIndex };
        }

        return { status: false, reason: 'no-handler', row: rowData, rowIndex };
    }, [deleteEnabled, findRowByKey, gridData, onRowDelete]);

    const handleContextMenuDelete = () => {
        const rowKey = contextMenuState?.rowKey;
        setContextMenuState(null);
        setIsEditOptionHovered(false);
        setIsDeleteOptionHovered(false);
        if (!rowKey) {
            return;
        }
        requestDeleteRow(rowKey);
    };

    const handleContextMenuEdit = () => {
        const rowKey = contextMenuState?.rowKey;
        setContextMenuState(null);
        setIsEditOptionHovered(false);
        setIsDeleteOptionHovered(false);
        if (!rowKey) {
            return;
        }
        requestEditRow(rowKey);
    };

    const handleKeyDown = (event) => {
        if (disabled) return;
        if (editingState) return;
        if (event.key === 'Enter') {
            if (!selectedRowKey || !selectedColumnKey) return;
            event.preventDefault();
            moveSelectionToNextColumn();
            return;
        }
        if (event.key === 'F2') {
            if (!selectedRowKey || !selectedColumnKey) return;
            event.preventDefault();
            const rowMeta = displayRows.find((row) => row.rowKey === selectedRowKey);
            const column = normalizedColumns.find((col) => col.fieldName === selectedColumnKey);
            if (rowMeta && column) {
                startEditing(rowMeta, column);
            }
            return;
        }
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            moveRowSelection(1);
            return;
        }
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            moveRowSelection(-1);
            return;
        }
        if (selectionModeResolved === 'cell') {
            if (event.key === 'ArrowRight') {
                event.preventDefault();
                moveColumnSelection(1);
            } else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                moveColumnSelection(-1);
            }
        }
    };

    const handleDeleteSelectedRow = useCallback(() => {
        return requestDeleteRow(selectedRowKey);
    }, [requestDeleteRow, selectedRowKey]);

    const handleEditSelectedRow = useCallback(() => {
        return requestEditRow(selectedRowKey);
    }, [requestEditRow, selectedRowKey]);

    // Public imperative API so parents can query or mutate the grid programmatically.
    useImperativeHandle(ref, () => ({
        getSelectedRow: () => {
            if (!selectedRowKey) return false;
            const row = findRowByKey(selectedRowKey);
            if (!row) return false;
            return stripMetaFromRow(row);
        },
        getAllRows: () => gridData.map(stripMetaFromRow),
        setData: (rows = []) => {
            const nextGridData = buildRowsWithRuntimeIds(rows);
            rowIdCounter.current = nextGridData.length;
            setGridData(nextGridData);
            setSortConfig({ field: null, direction: null });
            setSelectedRowKey(null);
            setSelectedColumnKey(firstEnabledColumnKey);
            stopEditing();
        },
        appendRow: (initialValues = {}) => {
            const newRow = {
                ...createEmptyRow(normalizedColumns),
                ...initialValues,
                __rowId: `coregrid-row-${rowIdCounter.current++}`,
            };
            setGridData((prev) => [...prev, newRow]);
            return stripMetaFromRow(newRow);
        },
        editSelectedRow: () => handleEditSelectedRow(),
        deleteSelectedRow: () => handleDeleteSelectedRow(),
    }), [
        gridData,
        normalizedColumns,
        selectedRowKey,
        firstEnabledColumnKey,
        buildRowsWithRuntimeIds,
        findRowByKey,
        handleEditSelectedRow,
        handleDeleteSelectedRow,
    ]);

    const renderBooleanDisplay = (checked) => (
        <span
            className={`coregrid-checkbox ${checked ? 'checked' : ''}`}
            style={{
                ...coreGridStyles.checkbox,
                ...(checked ? coreGridStyles.checkboxChecked : {}),
            }}
        >
            <span
                className="coregrid-checkbox-indicator"
                style={{
                    ...coreGridStyles.checkboxIndicator,
                    ...(checked ? coreGridStyles.checkboxIndicatorChecked : {}),
                }}
            />
        </span>
    );

    const closeMountedAction = () => setMountedActionState(null);

    const handleActionClick = (event, rowMeta, column) => {
        event.preventDefault();
        event.stopPropagation();
        if (disabled || column.disabled || rowMeta.isPlaceholder) return;

        setSelectedRowKey(rowMeta.rowKey);
        setSelectedColumnKey(column.fieldName);
        focusContainer();

        if (!column.actionMountTarget) return;

        const sourceRow = findRowByKey(rowMeta.rowKey) || rowMeta.data;
        const rowData = stripMetaFromRow(sourceRow);
        const rowIndex = gridData.findIndex((item) => item.__rowId === rowMeta.rowKey);

        setMountedActionState({
            mountTarget: column.actionMountTarget,
            row: rowData,
            rowIndex,
            rowKey: rowMeta.rowKey,
            column,
        });
    };

    const renderMountedAction = () => {
        if (!mountedActionState || !mountedActionState.mountTarget) return null;

        const componentProps = {
            open: true,
            row: mountedActionState.row,
            rowIndex: mountedActionState.rowIndex,
            rowKey: mountedActionState.rowKey,
            column: mountedActionState.column,
            close: closeMountedAction,
            onClose: closeMountedAction,
        };

        if (React.isValidElement(mountedActionState.mountTarget)) {
            return React.cloneElement(mountedActionState.mountTarget, componentProps);
        }

        if (typeof mountedActionState.mountTarget === 'function') {
            return React.createElement(mountedActionState.mountTarget, componentProps);
        }

        return null;
    };

    const resolveActionDisabled = (rowMeta, column) => {
        const rule = column?.actionDisabledRule;
        if (typeof rule !== 'function') return Boolean(rule);

        const sourceRow = findRowByKey(rowMeta.rowKey) || rowMeta.data;
        const rowData = stripMetaFromRow(sourceRow);
        const rowIndex = gridData.findIndex((item) => item.__rowId === rowMeta.rowKey);

        try {
            return Boolean(rule(rowData, {
                row: rowData,
                rowIndex,
                rowKey: rowMeta.rowKey,
                column,
            }));
        } catch (error) {
            console.error('CoreGrid action disabled rule error:', error);
            return true;
        }
    };

    const resolveActionButtonColor = (rowMeta, column) => {
        const colorRule = column?.actionColorRule;
        if (typeof colorRule !== 'function') {
            return column?.actionColor || '#1976d2';
        }

        const sourceRow = findRowByKey(rowMeta.rowKey) || rowMeta.data;
        const rowData = stripMetaFromRow(sourceRow);
        const rowIndex = gridData.findIndex((item) => item.__rowId === rowMeta.rowKey);

        try {
            const resolved = resolveActionColor(colorRule(rowData, {
                row: rowData,
                rowIndex,
                rowKey: rowMeta.rowKey,
                column,
            }));

            return resolved || column?.actionColor || '#1976d2';
        } catch (error) {
            console.error('CoreGrid action color rule error:', error);
            return column?.actionColor || '#1976d2';
        }
    };

    const renderActionButton = (rowMeta, column) => {
        const actionDisabledByRow = resolveActionDisabled(rowMeta, column);
        const actionDisabled = disabled || column.disabled || actionDisabledByRow || !column.actionMountTarget;
        const actionColor = resolveActionButtonColor(rowMeta, column);
        const iconElement = React.isValidElement(column.actionIcon)
            ? React.cloneElement(column.actionIcon, {
                'aria-hidden': true,
                focusable: false,
            })
            : null;

        return (
            <button
                type="button"
                className="coregrid-action-button"
                style={{
                    ...coreGridStyles.actionButton,
                    color: actionColor,
                    ...(actionDisabled ? coreGridStyles.actionButtonDisabled : {}),
                }}
                disabled={actionDisabled}
                onClick={(event) => handleActionClick(event, rowMeta, column)}
                aria-label={column.label || 'Accion'}
                title={column.label || ''}
            >
                <span style={coreGridStyles.actionIconWrap}>{iconElement}</span>
            </button>
        );
    };

    const renderCellContent = (rowMeta, column) => {
        const isEditing =
            editingState &&
            editingState.rowKey === rowMeta.rowKey &&
            editingState.columnKey === column.fieldName;

        if (isEditing) {
            const commonEditorProps = {
                value: editingState.value,
                onChange: (nextValue) => setEditingState((prev) => (prev ? { ...prev, value: nextValue } : prev)),
                onCommit: (nextValue, options) => commitEditingValue(nextValue, options),
                onCancel: stopEditing,
                column,
            };
            if (column.type === 'number') {
                return (
                    <NumberCellEditor
                        {...commonEditorProps}
                        decimals={column.decimals || 0}
                    />
                );
            }
            if (column.type === 'date') {
                return <DateCellEditor {...commonEditorProps} />;
            }
            if (column.type === 'boolean') {
                return <BooleanCellEditor {...commonEditorProps} />;
            }
            return <TextCellEditor {...commonEditorProps} />;
        }

        if (column.type === 'toggle' && !rowMeta.isPlaceholder) {
            return (
                <ToggleCellEditor
                    value={rowMeta.data[column.fieldName]}
                    onToggle={() => handleToggle(rowMeta, column)}
                />
            );
        }

        if (column.type === 'action' && !rowMeta.isPlaceholder) {
            return renderActionButton(rowMeta, column);
        }

        if (rowMeta.isPlaceholder) {
            return <span className="coregrid-placeholder-value" style={coreGridStyles.placeholderValue} />;
        }

        const value = rowMeta.data[column.fieldName];
        if (column.type === 'number') {
            return formatNumberValue(value, column.decimals || 0);
        }
        if (column.type === 'date') {
            return formatDateForDisplay(value);
        }
        if (column.type === 'boolean') {
            return renderBooleanDisplay(Boolean(value));
        }
        return value ?? '';
    };

    const toggleSort = (column) => {
        if (disabled || column.disabled || !column.sortable) return;
        setSortConfig((prev) => {
            if (prev.field !== column.fieldName) return { field: column.fieldName, direction: 'asc' };
            if (prev.direction === 'asc') return { field: column.fieldName, direction: 'desc' };
            return { field: null, direction: null };
        });
    };

    const bodyStyle = {
        ...coreGridStyles.body,
        '--coregrid-visible-rows': Math.max(rowDisplayCount, 1),
    };
    const shouldRenderLabel = typeof label === 'string' ? label.trim() !== '' : Boolean(label);
    const rootStyle = {
        ...coreGridStyles.root,
        ...(disabled ? coreGridStyles.rootDisabled : {}),
    };
    const tableStyle = {
        ...coreGridStyles.table,
        ...(isGridFocused ? coreGridStyles.tableFocusWithin : {}),
    };

    return (
        <div
            className={`coregrid-root ${disabled ? 'coregrid-disabled' : ''}`}
            style={rootStyle}
            tabIndex={disabled ? -1 : 0}
            ref={containerRef}
            onKeyDown={handleKeyDown}
            onFocusCapture={() => setIsGridFocused(true)}
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                    setIsGridFocused(false);
                }
            }}
        >
            {shouldRenderLabel && <div className="coregrid-label" style={coreGridStyles.label}>{label}</div>}
            <div className="coregrid-table" style={tableStyle}>
                <div className="coregrid-header-row" style={coreGridStyles.headerRow}>
                    {visibleColumns.map((column, columnIndex) => {
                        const isSorted = sortConfig.field === column.fieldName && sortConfig.direction;
                        const dimensionStyle = columnDimensions[column.fieldName] || { width: 'auto', flex: '0 0 auto' };
                        const isHeaderHovered = hoveredHeaderKey === column.fieldName;
                        const headerJustifyContent = column.sortable
                            ? 'space-between'
                            : alignToJustifyContent(column.align);
                        const headerCellStyle = {
                            ...coreGridStyles.headerCell,
                            ...dimensionStyle,
                            justifyContent: headerJustifyContent,
                            textAlign: column.align,
                            ...(column.sortable ? coreGridStyles.headerCellSortable : {}),
                            ...(column.disabled ? coreGridStyles.headerCellDisabled : {}),
                            ...(isSorted ? coreGridStyles.headerCellSorted : {}),
                            ...(isHeaderHovered && column.sortable && !column.disabled ? coreGridStyles.headerCellSortableHover : {}),
                            ...(columnIndex === visibleColumns.length - 1 ? coreGridStyles.headerCellLast : {}),
                        };
                        return (
                            <div
                                key={column.fieldName}
                                className={`coregrid-header-cell ${column.disabled ? 'disabled' : ''} ${column.sortable ? 'sortable' : ''} ${isSorted ? 'sorted' : ''}`}
                                style={headerCellStyle}
                                onClick={() => toggleSort(column)}
                                onMouseEnter={() => setHoveredHeaderKey(column.fieldName)}
                                onMouseLeave={() => setHoveredHeaderKey((prev) => (prev === column.fieldName ? null : prev))}
                                role="columnheader"
                                aria-sort={isSorted ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                            >
                                <span>{column.label}</span>
                                {column.sortable && (
                                    <span className="coregrid-sort-icons" style={coreGridStyles.sortIcons}>
                                        <BiChevronUp
                                            className={isSorted && sortConfig.direction === 'asc' ? 'active' : ''}
                                            style={isSorted && sortConfig.direction === 'asc' ? coreGridStyles.sortIconActive : undefined}
                                        />
                                        <BiChevronDown
                                            className={isSorted && sortConfig.direction === 'desc' ? 'active' : ''}
                                            style={isSorted && sortConfig.direction === 'desc' ? coreGridStyles.sortIconActive : undefined}
                                        />
                                    </span>
                                )}
                            </div>
                        );
                    })}
                </div>
                <div className="coregrid-body" style={bodyStyle} ref={bodyRef}>
                    {displayRows.map((rowMeta, rowIndex) => {
                        const isRowSelected = selectedRowKey === rowMeta.rowKey;
                        const isRowModeSelected = isRowSelected && selectionModeResolved === 'row';
                        const isRowHovered = hoveredRowKey === rowMeta.rowKey;
                        const rowStyle = {
                            ...coreGridStyles.row,
                            ...(isRowModeSelected ? coreGridStyles.rowSelected : {}),
                            ...(isRowHovered ? coreGridStyles.rowHover : {}),
                            ...(selectionModeResolved === 'row' && !disabled ? coreGridStyles.rowSelectable : {}),
                            ...(rowIndex === displayRows.length - 1 ? coreGridStyles.rowLast : {}),
                        };
                        return (
                            <div
                                key={rowMeta.rowKey}
                                data-row-key={rowMeta.rowKey}
                                className={`coregrid-row ${isRowModeSelected ? 'selected' : ''} ${rowMeta.isPlaceholder ? 'placeholder' : ''}`}
                                style={rowStyle}
                                onMouseEnter={() => setHoveredRowKey(rowMeta.rowKey)}
                                onMouseLeave={() => setHoveredRowKey((prev) => (prev === rowMeta.rowKey ? null : prev))}
                            >
                                {visibleColumns.map((column, columnIndex) => {
                                    const isCellSelected =
                                        isRowSelected &&
                                        selectionModeResolved === 'cell' &&
                                        selectedColumnKey === column.fieldName;
                                    const isEditing =
                                        editingState &&
                                        editingState.rowKey === rowMeta.rowKey &&
                                        editingState.columnKey === column.fieldName;
                                    const dimensionStyle = columnDimensions[column.fieldName] || { width: 'auto', flex: '0 0 auto' };
                                    const columnBackground = column.type === 'action' ? '#fff' : (column.color || '#fff');
                                    const cellStyle = {
                                        ...coreGridStyles.cell,
                                        ...dimensionStyle,
                                        background: columnBackground,
                                        ...(column.type === 'action' ? coreGridStyles.cellAction : {}),
                                        ...(selectionModeResolved === 'row' && !disabled ? coreGridStyles.cellRowSelectable : {}),
                                        ...(column.editable && !column.disabled ? coreGridStyles.cellEditable : {}),
                                        ...(column.disabled ? coreGridStyles.cellDisabled : {}),
                                        ...(isRowModeSelected ? coreGridStyles.cellRowSelected : {}),
                                        ...(isCellSelected ? coreGridStyles.cellSelected : {}),
                                        ...(isEditing ? coreGridStyles.cellEditing : {}),
                                        ...(columnIndex === visibleColumns.length - 1 ? coreGridStyles.cellLast : {}),
                                    };
                                    const cellValueStyle = {
                                        ...coreGridStyles.cellValue,
                                        justifyContent: alignToJustifyContent(column.align),
                                        textAlign: column.align,
                                        ...(column.type === 'action' ? coreGridStyles.cellValueAction : {}),
                                        ...(rowMeta.isPlaceholder ? coreGridStyles.rowPlaceholderCellValue : {}),
                                    };
                                    return (
                                        <div
                                            key={`${rowMeta.rowKey}-${column.fieldName}`}
                                            data-cell-key={column.fieldName}
                                            className={`coregrid-cell ${column.editable ? 'editable' : ''} ${column.disabled ? 'disabled' : ''} ${isCellSelected ? 'selected' : ''} ${isEditing ? 'editing' : ''}`}
                                            style={cellStyle}
                                            onClick={() => handleCellClick(rowMeta, column)}
                                            onContextMenu={(event) => openContextMenu(event, rowMeta, column)}
                                            onDoubleClick={() => startEditing(rowMeta, column)}
                                        >
                                            <div className="coregrid-cell-value" style={cellValueStyle}>
                                                {renderCellContent(rowMeta, column)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            </div>

            {contextMenuState && (
                <div
                    className="coregrid-context-menu"
                    style={{
                        ...coreGridStyles.contextMenu,
                        left: `${contextMenuState.x}px`,
                        top: `${contextMenuState.y}px`,
                    }}
                    onClick={(event) => event.stopPropagation()}
                    onContextMenu={(event) => event.preventDefault()}
                >
                    {editEnabled && typeof onRowEdit === 'function' && (
                        <button
                            type="button"
                            className="coregrid-context-menu-action edit"
                            style={{
                                ...coreGridStyles.contextMenuAction,
                                ...(isEditOptionHovered ? coreGridStyles.contextMenuActionHover : {}),
                            }}
                            onMouseEnter={() => setIsEditOptionHovered(true)}
                            onMouseLeave={() => setIsEditOptionHovered(false)}
                            onClick={handleContextMenuEdit}
                        >
                            <BiEdit />
                            <span>Modificar</span>
                        </button>
                    )}
                    {deleteEnabled && (
                        <button
                            type="button"
                            className="coregrid-context-menu-action delete"
                            style={{
                                ...coreGridStyles.contextMenuAction,
                                ...(isDeleteOptionHovered ? coreGridStyles.contextMenuActionHover : {}),
                            }}
                            onMouseEnter={() => setIsDeleteOptionHovered(true)}
                            onMouseLeave={() => setIsDeleteOptionHovered(false)}
                            onClick={handleContextMenuDelete}
                        >
                            <BiTrash />
                            <span>Eliminar</span>
                        </button>
                    )}
                </div>
            )}

            {renderMountedAction()}
        </div>
    );
});

const NumberCellEditor = ({ value, onChange, onCommit, onCancel, decimals = 2, column }) => {
    const inputRef = useRef(null);
    const [isClearHovered, setIsClearHovered] = useState(false);

    useEffect(() => {
        if (inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, []);

    const handleBlur = () => onCommit(normalizeNumberForCommit(value, decimals));
    const handleKeyDown = (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            onCommit(normalizeNumberForCommit(value, decimals), { advance: true });
        } else if (event.key === 'Escape') {
            event.preventDefault();
            onCancel();
        }
    };

    return (
        <div className="coregrid-editor" style={coreGridStyles.editor}>
            <input
                ref={inputRef}
                type="text"
                className="coregrid-editor-input number"
                style={{
                    ...coreGridStyles.editorInput,
                    textAlign: column?.align || 'right',
                }}
                value={value ?? ''}
                onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '' || raw === '-' || raw === '.' || raw === '-.') {
                        onChange(raw);
                        return;
                    }
                    onChange(cleanNumberInput(raw, decimals));
                }}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                inputMode="decimal"
                autoComplete="off"
            />
            {value && value.length > 0 && parseFloat(value) !== 0 && (
                <button
                    type="button"
                    className="coregrid-editor-clear"
                    style={{
                        ...coreGridStyles.editorClear,
                        ...(isClearHovered ? coreGridStyles.editorClearHover : {}),
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setIsClearHovered(true)}
                    onMouseLeave={() => setIsClearHovered(false)}
                    onClick={() => onChange('')}
                >
                    ×
                </button>
            )}
        </div>
    );
};

const TextCellEditor = ({ value, onChange, onCommit, onCancel, column }) => {
    const inputRef = useRef(null);
    const [isClearHovered, setIsClearHovered] = useState(false);
    useEffect(() => {
        if (inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, []);

    const handleBlur = () => onCommit(value ?? '');
    const handleKeyDown = (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            onCommit(value ?? '', { advance: true });
        } else if (event.key === 'Escape') {
            event.preventDefault();
            onCancel();
        }
    };

    const handleChange = (event) => {
        let nextValue = event.target.value;
        if (column.entryMode === 'lower') nextValue = nextValue.toLowerCase();
        if (column.entryMode === 'upper') nextValue = nextValue.toUpperCase();
        onChange(nextValue);
    };

    return (
        <div className="coregrid-editor" style={coreGridStyles.editor}>
            <input
                ref={inputRef}
                type="text"
                className="coregrid-editor-input"
                style={{
                    ...coreGridStyles.editorInput,
                    textAlign: column?.align || 'left',
                }}
                value={value ?? ''}
                onChange={handleChange}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                autoComplete="off"
            />
            {value && value.length > 0 && (
                <button
                    type="button"
                    className="coregrid-editor-clear"
                    style={{
                        ...coreGridStyles.editorClear,
                        ...(isClearHovered ? coreGridStyles.editorClearHover : {}),
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setIsClearHovered(true)}
                    onMouseLeave={() => setIsClearHovered(false)}
                    onClick={() => onChange('')}
                >
                    ×
                </button>
            )}
        </div>
    );
};

const DateCellEditor = ({ value, onChange, onCommit, onCancel, column }) => {
    const inputRef = useRef(null);
    useEffect(() => {
        if (inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, []);

    const handleBlur = () => onCommit(value ?? '');
    const handleKeyDown = (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            onCommit(value ?? '', { advance: true });
        } else if (event.key === 'Escape') {
            event.preventDefault();
            onCancel();
        }
    };

    return (
        <div className="coregrid-editor" style={coreGridStyles.editor}>
            <input
                ref={inputRef}
                type="text"
                className="coregrid-editor-input"
                style={{
                    ...coreGridStyles.editorInput,
                    textAlign: column?.align || 'left',
                }}
                value={value ?? ''}
                onChange={(e) => onChange(e.target.value)}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                placeholder="dd/mm/aaaa"
                autoComplete="off"
                inputMode="numeric"
            />
        </div>
    );
};

const ToggleCellEditor = ({ value, onToggle }) => {
    const normalized = value === '1' || value === 1 || value === true || value === 'true' ? '1' : '0';
    const isChecked = normalized === '1';
    return (
        <button
            type="button"
            role="switch"
            aria-checked={isChecked}
            onClick={(e) => { e.stopPropagation(); onToggle(); }}
            style={{
                width: 32,
                height: 18,
                borderRadius: 9,
                border: 'none',
                cursor: 'pointer',
                position: 'relative',
                backgroundColor: isChecked ? '#4caf50' : '#ccc',
                transition: 'background-color 0.2s',
                padding: 0,
                outline: 'none',
                verticalAlign: 'middle',
            }}
        >
            <span style={{
                display: 'block',
                width: 14,
                height: 14,
                borderRadius: '50%',
                backgroundColor: '#fff',
                position: 'absolute',
                top: 2,
                left: isChecked ? 16 : 2,
                transition: 'left 0.2s',
                boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
            }} />
        </button>
    );
};

const BooleanCellEditor = ({ value, onCommit, onCancel }) => {
    const inputRef = useRef(null);
    const checkedValue = !!value;
    useEffect(() => {
        if (inputRef.current) {
            inputRef.current.focus();
        }
    }, []);

    const handleChange = (event) => {
        onCommit(event.target.checked);
    };

    const handleKeyDown = (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            onCancel();
        }
    };

    return (
        <label className="coregrid-editor-checkbox" style={coreGridStyles.editorCheckbox}>
            <input
                ref={inputRef}
                type="checkbox"
                checked={checkedValue}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                style={coreGridStyles.editorCheckboxInput}
            />
            <span
                className={`coregrid-checkbox ${checkedValue ? 'checked' : ''}`}
                style={{
                    ...coreGridStyles.checkbox,
                    ...(checkedValue ? coreGridStyles.checkboxChecked : {}),
                }}
            >
                <span
                    className="coregrid-checkbox-indicator"
                    style={{
                        ...coreGridStyles.checkboxIndicator,
                        ...(checkedValue ? coreGridStyles.checkboxIndicatorChecked : {}),
                    }}
                />
            </span>
        </label>
    );
};

export default CoreGrid;
