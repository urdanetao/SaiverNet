import { useEffect, useMemo, useRef, useState } from "react";
import { IoMdRefresh, IoMdSearch } from "react-icons/io";
import { COLOR_MAP, ENTRY_MODE } from "../../util/constants";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import CoreButton from "../CoreButton/CoreButton";
import CoreGrid from "../CoreGrid/CoreGrid";
import CoreGroup from "../CoreGroup/CoreGroup";
import CoreModal from "../CoreModal/CoreModal";
import CoreText from "../CoreText/CoreText";
import CoreVSep from "../CoreVSep/CoreVSep";
import CoreWindow from "../CoreWindow/CoreWindow";

const DEBOUNCE_MS = 300;

const normalizeColumns = (columns = []) => {
    if (!Array.isArray(columns)) {
        return [];
    }

    return columns.map((column, index) => ({
        label: column?.title || `Columna ${index + 1}`,
        fieldName: column?.field || `field_${index}`,
        align: column?.align,
        width: column?.width,
        hidden: Boolean(column?.hidden),
    }));
};

const normalizeRows = (data) => {
    if (Array.isArray(data)) {
        return data.map((row) => ({ ...row }));
    }

    if (Array.isArray(data?.d)) {
        return data.d.map((row) => ({ ...row }));
    }

    return [];
};

const CoreSearch = ({
    open = false,
    onClose,
    onSelect,
    title = "Busqueda",
    columns = [],
    returnField = "",
    apiFunctionName = "",
    showMaxRows = 10,
    preloadData = false,
    filterRows = null,
}) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const gridRef = useRef(null);
    const debounceTimerRef = useRef(null);

    const [textToSearch, setTextToSearch] = useState("");
    const [gridData, setGridData] = useState([]);
    const [allData, setAllData] = useState([]);

    const gridColumns = useMemo(() => normalizeColumns(columns), [columns]);

    const loadAllData = async () => {
        if (typeof apiFunctionName !== "string") {
            setAllData([]);
            setGridData([]);
            return;
        }

        try {
            const result = await fetchData(apiFunctionName, { text: "" });
            if (!result?.status) {
                setAllData([]);
                setGridData([]);
                return;
            }

            const rows = normalizeRows(result.data);
            const filtered = typeof filterRows === "function" ? filterRows(rows) : rows;
            setAllData(filtered);
            setGridData(filtered);
        } catch {
            setAllData([]);
            setGridData([]);
        }
    };

    useEffect(() => {
        if (!open) {
            return;
        }

        setTextToSearch("");
        setGridData([]);
        setAllData([]);

        if (preloadData) {
            loadAllData();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, preloadData]);

    useEffect(() => {
        if (!preloadData || allData.length === 0) {
            return;
        }

        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
        }

        debounceTimerRef.current = setTimeout(() => {
            if (textToSearch === "") {
                setGridData(allData);
                return;
            }

            const searchText = textToSearch.toUpperCase();
            const visibleColumns = gridColumns.filter((col) => !col.hidden);

            const filtered = allData.filter((row) =>
                visibleColumns.some((col) => {
                    const value = String(row[col.fieldName] ?? "").toUpperCase();
                    return value.includes(searchText);
                })
            );

            setGridData(filtered);
        }, DEBOUNCE_MS);

        return () => {
            if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
            }
        };
    }, [textToSearch, preloadData, allData, gridColumns]);

    const closeModal = (payload) => {
        if (typeof onClose === "function") {
            onClose(payload);
        }
    };

    const handleSearch = async () => {
        if (preloadData) {
            await loadAllData();
            return;
        }

        if (typeof apiFunctionName !== "string") {
            setGridData([]);
            return;
        }

        try {
            const result = await fetchData(apiFunctionName, { text: textToSearch });
            if (!result?.status) {
                setGridData([]);
                return;
            }

            setGridData(normalizeRows(result.data));
        } catch {
            setGridData([]);
        }
    };

    const handleSelect = () => {
        const selectedRow = gridRef.current?.getSelectedRow();
        if (!selectedRow) {
            return;
        }

        const selectedValue = returnField
            ? selectedRow?.[returnField]
            : selectedRow;

        if (typeof onSelect === "function") {
            onSelect(selectedValue, selectedRow);
        }

        closeModal(selectedValue);
    };

    return (
        <CoreModal open={open} onClose={() => closeModal()} ariaLabel={title}>
            <CoreWindow title={title} color={COLOR_MAP.info} >
                <CoreGroup label="Busqueda General">
                    <div style={{ display: "flex", alignItems: "flex-end", gap: "10px" }}>
                        <CoreText
                            label="Buscar"
                            value={textToSearch}
                            onChange={(event) => setTextToSearch(event?.target?.value ?? "")}
                            onEnter={preloadData ? undefined : handleSearch}
                            entryMode={ENTRY_MODE.UPPER}
                            width="100%"
                            ignoreFormState={true}
                        />
                        <CoreButton
                            label=""
                            icon={preloadData ? <IoMdRefresh size={20} /> : <IoMdSearch size={20} />}
                            onClick={handleSearch}
                            color={COLOR_MAP.info}
                            width="50px"
                            ignoreFormState={true}
                        />
                    </div>

                    <CoreVSep />

                    <CoreGrid
                        ref={gridRef}
                        columns={gridColumns}
                        data={gridData}
                        rowDisplayCount={showMaxRows}
                    />

                    <CoreVSep />

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                        <CoreButton
                            label="Seleccionar"
                            onClick={handleSelect}
                            color={COLOR_MAP.info}
                            ignoreFormState={true}
                        />
                        <CoreButton
                            label="Cerrar"
                            onClick={() => closeModal()}
                            color={COLOR_MAP.error}
                            ignoreFormState={true}
                        />
                    </div>
                </CoreGroup>
            </CoreWindow>

            <BackdropLoader />
            <ErrorModal />
        </CoreModal>
    );
};

export default CoreSearch;
