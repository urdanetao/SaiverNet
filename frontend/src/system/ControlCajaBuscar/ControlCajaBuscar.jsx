import { useMemo, useRef, useState } from "react";
import { IoMdSearch } from "react-icons/io";
import {
    CoreButton,
    CoreDate,
    CoreGrid,
    CoreGroup,
    CoreModal,
    CoreSelect,
    CoreVSep,
    CoreWindow,
} from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { useToast } from "../../hooks/Toast";
import { COLOR_MAP } from "../../util/constants";

const styles = {
    filtersRow: {
        display: "flex",
        gap: "10px",
        alignItems: "flex-end",
    },
    searchButtonWrapper: {
        height: "50px",
        display: "flex",
        alignItems: "flex-end",
    },
    actionsRow: {
        display: "flex",
        justifyContent: "flex-end",
        gap: "10px",
    },
};

const defaultNroCajaOptions = [
    { value: "1", label: "CAJA 1" },
    { value: "2", label: "CAJA 2" },
    { value: "3", label: "CAJA 3" },
];

const createDefaultFilters = (initialFilters = {}) => ({
    fecha: initialFilters?.fecha || new Date().toISOString().split("T")[0],
    nrocaja: initialFilters?.nrocaja || "",
    codtarj: initialFilters?.codtarj || "",
});

const normalizeRowsForGrid = (rows = []) => {
    if (!Array.isArray(rows)) {
        return [];
    }

    return rows.map((row) => ({
        ...row,
        nrocaja:
            row?.nrocaja === undefined || row?.nrocaja === null || row?.nrocaja === ""
                ? ""
                : String(row.nrocaja).padStart(2, "0"),
        total:
            row?.total === undefined || row?.total === null || row?.total === ""
                ? ""
                : Number(row.total),
    }));
};

const ControlCajaBuscar = ({
    open = false,
    onClose,
    onSelectRecord,
    codTarjOptions = [],
    nroCajaOptions = defaultNroCajaOptions,
    initialFilters = {},
}) => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const gridRef = useRef(null);
    const [filters, setFilters] = useState(() => createDefaultFilters(initialFilters));
    const [gridData, setGridData] = useState([]);

    const gridColumns = useMemo(
        () => [
            { label: "ID", fieldName: "iditem", width: "50px", type: "string", hidden: true },
            { label: "NRO.", fieldName: "strid", width: "130px", type: "string" },
            { label: "CAJA No.", fieldName: "nrocaja", width: "100px", type: "string", align: "center" },
            { label: "MED. PAG.", fieldName: "codtarj", width: "100px", type: "string", align: "center" },
            { label: "TOTAL", fieldName: "total", width: "150px", type: "number", align: "right", decimals: 2 },
        ],
        [],
    );

    const canSearch =
        String(filters.fecha || "").trim() !== "" &&
        String(filters.nrocaja || "").trim() !== "" &&
        String(filters.codtarj || "").trim() !== "";

    const handleSearch = async () => {
        if (!canSearch) {
            showToast("Debe seleccionar fecha, caja y moneda para buscar.", "warning");
            return;
        }

        const result = await fetchData("controlCajaBuscarBuscar", {
            fecha: filters.fecha,
            nrocaja: filters.nrocaja,
            codtarj: filters.codtarj,
        });

        if (!result?.status) {
            setGridData([]);
            return;
        }

        const rawData = Array.isArray(result.data)
            ? result.data
            : Array.isArray(result.data?.d)
                ? result.data.d
                : [];

        setGridData(normalizeRowsForGrid(rawData));
    };

    const handleSelect = async (closeModal) => {
        const selectedRow = gridRef.current?.getSelectedRow();
        if (!selectedRow) {
            showToast("Debe seleccionar un registro del grid.", "warning");
            return;
        }

        if (typeof onSelectRecord !== "function") {
            showToast("No se definio la funcion de carga para el registro seleccionado.", "warning");
            return;
        }

        await onSelectRecord({
            selectedRow,
            filters,
        });

        closeModal();
    };

    return (
        <>
            <CoreModal
                open={open}
                onClose={onClose}
                ariaLabel="Buscar registro de control de caja"
            >
                {({ closeModal }) => (
                    <CoreWindow title="Buscar Control de Caja" color={COLOR_MAP.info}>
                        <CoreGroup label="Parametros de Busqueda">
                            <div style={styles.filtersRow}>
                                <CoreDate
                                    label="Fecha"
                                    value={filters.fecha}
                                    onChange={(event) =>
                                        setFilters((previous) => ({
                                            ...previous,
                                            fecha: event?.target?.value ?? "",
                                        }))
                                    }
                                    ignoreFormState={true}
                                />
                                <CoreSelect
                                    label="Nro. Caja"
                                    value={filters.nrocaja}
                                    onChange={(event) =>
                                        setFilters((previous) => ({
                                            ...previous,
                                            nrocaja: event?.target?.value ?? "",
                                        }))
                                    }
                                    options={nroCajaOptions}
                                    ignoreFormState={true}
                                    width={"120px"}
                                />
                                <CoreSelect
                                    label="Moneda"
                                    value={filters.codtarj}
                                    onChange={(event) =>
                                        setFilters((previous) => ({
                                            ...previous,
                                            codtarj: event?.target?.value ?? "",
                                        }))
                                    }
                                    options={codTarjOptions}
                                    ignoreFormState={true}
                                    width={"130px"}
                                />
                                <div style={styles.searchButtonWrapper}>
                                    <CoreButton
                                        icon={<IoMdSearch size={20} />}
                                        label=""
                                        onClick={handleSearch}
                                        color={COLOR_MAP.info}
                                        width={50}
                                        disabled={!canSearch}
                                        ignoreFormState={true}
                                    />
                                </div>
                            </div>
                        </CoreGroup>

                        <CoreVSep size={8} />

                        <CoreGrid
                            ref={gridRef}
                            label="Registros Encontrados"
                            columns={gridColumns}
                            data={gridData}
                            rowDisplayCount={7}
                            deleteEnabled={false}
                        />

                        <CoreVSep size={8} />

                        <div style={styles.actionsRow}>
                            <CoreButton
                                label="Cerrar"
                                onClick={closeModal}
                                color={COLOR_MAP.info}
                                ignoreFormState={true}
                            />
                            <CoreButton
                                label="Seleccionar"
                                onClick={() => handleSelect(closeModal)}
                                color={COLOR_MAP.success}
                                ignoreFormState={true}
                            />
                        </div>
                    </CoreWindow>
                )}
            </CoreModal>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default ControlCajaBuscar;
