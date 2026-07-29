import { useMemo, useState } from "react";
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

const nroCajaOptions = [
    { value: "0", label: "TODAS" },
    { value: "1", label: "CAJA 1" },
    { value: "2", label: "CAJA 2" },
    { value: "3", label: "CAJA 3" },
];

const createDefaultFilters = () => ({
    fecha: new Date().toISOString().split("T")[0],
    nrocaja: "0",
});

const ControlCajaResumen = ({
    open = false,
    onClose,
}) => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [filters, setFilters] = useState(createDefaultFilters);
    const [gridData, setGridData] = useState([]);

    const gridColumns = useMemo(
        () => [
            { label: "MED. PAG.", fieldName: "codtarj", width: "80px", type: "string" },
            { label: "PRECIO 1", fieldName: "totalprecio1", width: "120px", type: "number", align: "right", decimals: 2 },
            { label: "PRECIO 2", fieldName: "totalprecio2", width: "120px", type: "number", align: "right", decimals: 2 },
            { label: "PRECIO 3", fieldName: "totalprecio3", width: "120px", type: "number", align: "right", decimals: 2 },
            { label: "TOTAL MP", fieldName: "totalmp", width: "120px", type: "number", align: "right", decimals: 2 },
            { label: "RECIBIDO", fieldName: "monto", width: "120px", type: "number", align: "right", decimals: 2 },
            { label: "DIFERENCIA", fieldName: "diferencia", width: "120px", type: "number", align: "right", decimals: 2 },
        ],
        [],
    );

    const handleSearch = async () => {
        if (!filters.fecha) {
            showToast("Debe seleccionar una fecha para buscar.", "warning");
            return;
        }

        const result = await fetchData("controlCajaLoadResumen", {
            fecha: filters.fecha,
            nrocaja: filters.nrocaja,
        });

        if (!result?.status) {
            setGridData([]);
            return;
        }

        const rawData = Array.isArray(result.data) ? result.data : [];
        setGridData(rawData);
    };

    return (
        <>
            <CoreModal
                open={open}
                onClose={onClose}
                ariaLabel="Resumen de operaciones por fecha y medio de pago"
            >
                {({ closeModal }) => (
                    <CoreWindow title="Resumen de Operaciones por Fecha y Medio de Pago" color={COLOR_MAP.info}>
                        <CoreGroup label="Fecha del Resumen">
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
                                    label="No. Caja"
                                    value={filters.nrocaja}
                                    onChange={(event) =>
                                        setFilters((previous) => ({
                                            ...previous,
                                            nrocaja: event?.target?.value ?? "0",
                                        }))
                                    }
                                    options={nroCajaOptions}
                                    ignoreFormState={true}
                                    width={"120px"}
                                />
                                <div style={styles.searchButtonWrapper}>
                                    <CoreButton
                                        icon={<IoMdSearch size={20} />}
                                        label=""
                                        onClick={handleSearch}
                                        color={COLOR_MAP.info}
                                        width={50}
                                        ignoreFormState={true}
                                    />
                                </div>
                            </div>
                        </CoreGroup>

                        <CoreVSep size={8} />

                        <CoreGrid
                            label="Los montos incluyen el IGTF (si aplica)"
                            columns={gridColumns}
                            data={gridData}
                            rowDisplayCount={8}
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
                        </div>
                    </CoreWindow>
                )}
            </CoreModal>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default ControlCajaResumen;
