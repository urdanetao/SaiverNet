import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { LuWallet } from "react-icons/lu";
import { CgInsertAfterR } from "react-icons/cg";
import { GrDocumentText } from "react-icons/gr";
import { BiX } from "react-icons/bi";
import { BiTrash } from "react-icons/bi";
import {
    IoMdAdd,
    IoMdCreate,
    IoMdCloseCircle,
    IoMdSave,
    IoMdTrash,
    IoMdPrint,
    IoMdSearch,
} from "react-icons/io";
import {
    CoreDate,
    CoreGroup,
    CoreSelect,
    CoreText,
    CoreNumber,
    CoreVSep,
    CoreWindowForm,
    CoreSuggest,
    CoreGrid,
    CoreButton,
    showConfirm,
} from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { COLOR_MAP, ENTRY_MODE, FORMSTATE } from "../../util/constants";
import ControlCajaBuscar from "../ControlCajaBuscar/ControlCajaBuscar";
import ControlCajaResumen from "../ControlCajaResumen/ControlCajaResumen";
import ControlCajaReporte from "../ControlCajaReporte/ControlCajaReporte";

const styles = {
    container: {
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        padding: "0 8px",
    },
    fieldGrid: {
        display: "flex",
        gap: "10px",
    },
    totalDocumentoLabel: {
        color: "#2f6ea4",
        fontWeight: "600",
        letterSpacing: "0.2px",
    },
    totalDocumentoInput: {
        backgroundColor: "#f7fbff",
        borderColor: "#c8daf1",
        color: "#1f4f83",
        fontWeight: "700",
        boxShadow: "inset 0 0 0 1px #e5effb",
    },
};

const createInitialFormData = () => ({
    id: "",
    fecha: "",
    nrocaja: "",
    codtarj: "",
    tasa: "",
    tipooper: "",
    tasaigtf: "",
});

const getOptionFieldValue = (item, fieldName) => {
    if (!item || typeof item !== "object" || !fieldName) {
        return undefined;
    }

    if (Object.prototype.hasOwnProperty.call(item, fieldName)) {
        return item[fieldName];
    }

    const normalizedField = String(fieldName).toLowerCase();
    const matchedKey = Object.keys(item).find((key) => String(key).toLowerCase() === normalizedField);
    return matchedKey ? item[matchedKey] : undefined;
};

const cloneGridRows = (rows = []) => {
    if (!Array.isArray(rows)) {
        return [];
    }

    return rows.map((row) => ({ ...row }));
};

const ControlCaja = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const fetchDataRef = useRef(fetchData);
    const codProdSuggestRef = useRef(null);
    const formBackupRef = useRef(createInitialFormData());
    const gridBackupRef = useRef([]);

    useEffect(() => {
        fetchDataRef.current = fetchData;
    }, [fetchData]);

    const [formState, setFormState] = useState(FORMSTATE.NOSHOW);
    const [formData, setFormData] = useState(createInitialFormData);
    const [isBuscarModalOpen, setIsBuscarModalOpen] = useState(false);
    const [isResumenModalOpen, setIsResumenModalOpen] = useState(false);
    const [isReporteModalOpen, setIsReporteModalOpen] = useState(false);
    const [modalKeys, setModalKeys] = useState({ buscar: 0, resumen: 0, reporte: 0 });

    const nroCajaOptions = [
        { value: "1", label: "Caja 1" },
        { value: "2", label: "Caja 2" },
        { value: "3", label: "Caja 3" },
    ];

    const [codTarjMonedasOptions, setCodTarjMonedasOptions] = useState([]);
    const [codTarjMonedasData, setCodTarjMonedasData] = useState([]);

    const codTarjMonedasOnChange = (selectedValue) => {
        const selectedOption = codTarjMonedasData.find((item) => item.codtarj === selectedValue);
        if (selectedOption) {
            setFormData((previous) => ({
                ...previous,
                codtarj: selectedValue,
                tasa: String(selectedOption.tasa || "0"),
                tipooper: String(selectedOption.tipooper || "0"),
                tasaigtf: String(selectedOption.tasaigtf || "0"),
            }));
        } else {
            setFormData((previous) => ({
                ...previous,
                codtarj: selectedValue,
                tasa: "0",
                tipooper: "0",
                tasaigtf: "0",
            }));
        }
    };

    useEffect(() => {
        const fetchCodTarh = async () => {
            const result = await fetchDataRef.current("saintLoadMediosPago", {});
            if (result.status) {
                setCodTarjMonedasOptions(result.data.map((item) => ({
                    value: item.codtarj,
                    label: item.codtarj,
                })));
                setCodTarjMonedasData(result.data);
            }
        };
        fetchCodTarh();
    }, []);

    const [productosOptions, setProductosOptions] = useState([]);

    useEffect(() => {
        let isCancelled = false;

        const loadProductos = async () => {
            try {
                const response = await fetchDataRef.current("saintProductosLoad", {});
                if (isCancelled) {
                    return;
                }

                if (!response?.status) {
                    setProductosOptions([]);
                    return;
                }

                setProductosOptions(Array.isArray(response.data) ? response.data : []);
            } catch {
                if (!isCancelled) {
                    setProductosOptions([]);
                }
            }
        };

        loadProductos();

        return () => {
            isCancelled = true;
        };
    }, []);

    const emptyRecord = {
        iditem: "",
        precio1: "",
        precio2: "",
        precio3: "",
        codprod: "",
        descrip: "",
        tipoprecio: "1",
        cantidad: "1",
        monto: "",
    };

    const [recordData, setRecordData] = useState(emptyRecord);
    const [gridData, setGridData] = useState([]);
    const [editingDetailRowIndex, setEditingDetailRowIndex] = useState(null);

    const afterNew = () => {
        setFormData({
            ...createInitialFormData(),
            fecha: new Date().toISOString().split("T")[0],
            nrocaja: lastSelectedCajaRef.current || "",
        });
    };

    const tipoPrecioOptions = [
        { value: "1", label: "Precio 1" },
        { value: "2", label: "Precio 2" },
        { value: "3", label: "Precio 3" },
    ];

    const gridColumns = useMemo(() => ([
        { label: "ID", fieldName: "iditem", width: "50px", type: "date", hidden: true },
        { label: "PRECIO 1", fieldName: "precio1", width: "50px", type: "number", hidden: true },
        { label: "PRECIO 2", fieldName: "precio2", width: "100px", type: "number", hidden: true },
        { label: "PRECIO 3", fieldName: "precio3", width: "60px", type: "number", hidden: true },
        { label: "CODIGO", fieldName: "codprod", width: "120px", type: "string" },
        { label: "DESCRIPCION", fieldName: "descrip", width: "410px", type: "string" },
        { label: "T. PRECIO", fieldName: "tipoprecio", width: "120px", type: "string" },
        { label: "CANTIDAD", fieldName: "cantidad", width: "100px", type: "number", align: "right" },
        { label: "MONTO", fieldName: "monto", width: "140px", type: "number", align: "right" },
    ]), []);

    const clearDetailRecordEditor = () => {
        setRecordData(emptyRecord);
        setEditingDetailRowIndex(null);

        requestAnimationFrame(() => {
            codProdSuggestRef.current?.focus();
        });
    };

    const handleAddRecord = () => {
        if (!recordData.codprod) {
            return;
        }
        if (!recordData.tipoprecio) {
            return;
        }
        if (!recordData.cantidad || isNaN(recordData.cantidad) || Number(recordData.cantidad) <= 0) {
            return;
        }

        if (typeof editingDetailRowIndex === "number" && editingDetailRowIndex >= 0) {
            setGridData((previous) => previous.map((item, index) => {
                if (index !== editingDetailRowIndex) {
                    return item;
                }

                return { ...recordData };
            }));
        } else {
            setGridData((previous) => [...previous, { ...recordData }]);
        }

        clearDetailRecordEditor();
    };

    const handleCancelDetailEdit = () => {
        if (formState !== FORMSTATE.EDITING) {
            return;
        }

        clearDetailRecordEditor();
    };

    const onRowEditHandler = ({ row, rowIndex }) => {
        if (typeof rowIndex !== "number" || rowIndex < 0) {
            return;
        }

        setRecordData({
            ...emptyRecord,
            ...row,
            iditem: String(row?.iditem ?? ""),
            codprod: String(row?.codprod ?? ""),
            descrip: String(row?.descrip ?? ""),
            tipoprecio: String(row?.tipoprecio ?? "1"),
            cantidad: String(row?.cantidad ?? "1"),
            monto: String(row?.monto ?? ""),
            precio1: String(row?.precio1 ?? ""),
            precio2: String(row?.precio2 ?? ""),
            precio3: String(row?.precio3 ?? ""),
        });
        setEditingDetailRowIndex(rowIndex);

        requestAnimationFrame(() => {
            codProdSuggestRef.current?.focus();
        });
    };

    const onRowDeleteHandler = ({ row, rowIndex }) => {
        if (typeof rowIndex !== "number" || rowIndex < 0) {
            return;
        }

        showConfirm({
            icon: <BiTrash size={18} />,
            text: row?.descrip
                ? `Se eliminara ${row.descrip}. Desea continuar?`
                : "Se eliminara la fila seleccionada. Desea continuar?",
            okLabel: "Eliminar",
            cancelLabel: "Cancelar",
            okAction: () => {
                setGridData((previous) => previous.filter((_, index) => index !== rowIndex));

                setEditingDetailRowIndex((previousIndex) => {
                    if (typeof previousIndex !== "number") {
                        return null;
                    }

                    if (previousIndex === rowIndex) {
                        setRecordData(emptyRecord);
                        return null;
                    }

                    if (previousIndex > rowIndex) {
                        return previousIndex - 1;
                    }

                    return previousIndex;
                });
            },
        });
    };

    const executeDeleteDocument = async (id) => {
        // Ejecuta la llamada a la API.
        const response = await fetchData('controlCajaDeleteDocument', {id: id});
        if (response?.status !== true) {
            return;
        }

        const emptyForm = createInitialFormData();
        formBackupRef.current = { ...emptyForm };
        gridBackupRef.current = [];
        setFormData(emptyForm);
        setGridData([]);
        setRecordData(emptyRecord);
        setEditingDetailRowIndex(null);
        setFormState(FORMSTATE.NOSHOW);
    };

    const handleWindowAdd = () => {
        formBackupRef.current = { ...formData };
        gridBackupRef.current = cloneGridRows(gridData);
        afterNew();
        setGridData([]);
        setRecordData(emptyRecord);
        setEditingDetailRowIndex(null);
        setFormState(FORMSTATE.EDITING);
    };

    const handleWindowEdit = () => {
        formBackupRef.current = { ...formData };
        gridBackupRef.current = cloneGridRows(gridData);
        setFormState(FORMSTATE.EDITING);
    };

    const handleWindowCancel = () => {
        const restored = { ...formBackupRef.current };
        const restoredGridData = cloneGridRows(gridBackupRef.current);
        setFormData(restored);
        setGridData(restoredGridData);
        setRecordData(emptyRecord);
        setEditingDetailRowIndex(null);

        const idValue = String(restored?.id ?? "").trim();
        setFormState(idValue === "" ? FORMSTATE.NOSHOW : FORMSTATE.SHOWING);
    };

    const handleWindowSave = async () => {
        const params = {
            r: formData,
            d: gridData,
        };

        const response = await fetchData("controlCajaSaveDocument", params);
        if (response?.status !== true) {
            return;
        }

        const savedRecord = response.data;
        setFormData((previous) => ({ ...previous, ...savedRecord.r }));
        setGridData(savedRecord.d || []);
        setRecordData(emptyRecord);
        setEditingDetailRowIndex(null);
        setFormState(FORMSTATE.SHOWING);
    };

    const handleWindowDelete = () => {
        showConfirm({
            icon: <BiTrash size={18} />,
            text: "Se eliminara el registro completo junto a su detalle. Desea continuar?",
            okLabel: "Eliminar",
            cancelLabel: "Cancelar",
            okAction: () => executeDeleteDocument(formData.id),
            color: COLOR_MAP.error,
        });
    };

    const handleWindowPrint = useCallback(() => {
        setModalKeys((prev) => ({ ...prev, reporte: prev.reporte + 1 }));
        setIsReporteModalOpen(true);
    }, []);

    const handleWindowSearch = useCallback(() => {
        setModalKeys((prev) => ({ ...prev, buscar: prev.buscar + 1 }));
        setIsBuscarModalOpen(true);
    }, []);

    const handleSelectedRecord = async ({ selectedRow }) => {
        const selectedId = selectedRow?.iditem;
        if (selectedId === undefined || selectedId === null || String(selectedId).trim() === "") {
            return;
        }

        const result = await fetchData("controlCajaBuscarBuscar", { id: selectedId });
        if (!result?.status) {
            return;
        }

        const responseData = result.data;
        if (!responseData || typeof responseData !== "object") {
            return;
        }

        const recordHeader = responseData?.r || {};
        const recordDetail = Array.isArray(responseData?.d) ? responseData.d : [];
        const nextFormData = {
            ...createInitialFormData(),
            ...recordHeader,
        };

        formBackupRef.current = { ...nextFormData };
        gridBackupRef.current = cloneGridRows(recordDetail);
        setFormData(nextFormData);
        setGridData(recordDetail);
        setRecordData(emptyRecord);
        setEditingDetailRowIndex(null);
        setFormState(FORMSTATE.SHOWING);
    };

    const handleShowSumary = useCallback(() => {
        setModalKeys((prev) => ({ ...prev, resumen: prev.resumen + 1 }));
        setIsResumenModalOpen(true);
    }, [])

    const isEditingDetailRow = typeof editingDetailRowIndex === "number" && editingDetailRowIndex >= 0;
    const hasDetailDraft = String(recordData?.codprod ?? "").trim() !== ""
        || String(recordData?.descrip ?? "").trim() !== ""
        || String(recordData?.monto ?? "").trim() !== "";
    const canCancelDetailEdit = formState === FORMSTATE.EDITING && (isEditingDetailRow || hasDetailDraft);

    // Variable para almacenar la ultima caja selecccionada, se utiliza para inicializar
    // el valor de nro de caja al agregar un nuevo registro.
    const lastSelectedCajaRef = useRef("");

    // Definicion de botones para el action bar de CoreWindowForm.
    const actionButtons = [
        {
            label: "Agregar un nuevo registro",
            icon: <IoMdAdd size={22} />,
            disabled: !(formState === FORMSTATE.NOSHOW || formState === FORMSTATE.SHOWING),
            onClick: handleWindowAdd,
        },
        {
            label: "Editar el registro actual",
            icon: <IoMdCreate size={20} />,
            disabled: formState !== FORMSTATE.SHOWING,
            onClick: handleWindowEdit,
        },
        {
            label: "Cancelar los cambios realizados al registro",
            icon: <IoMdCloseCircle size={22} />,
            disabled: formState !== FORMSTATE.EDITING,
            onClick: handleWindowCancel,
        },
        {
            label: "Guardar los cambios realizados al registro",
            icon: <IoMdSave size={20} />,
            disabled: formState !== FORMSTATE.EDITING,
            onClick: handleWindowSave,
        },
        {
            label: "Eliminar el registro actual",
            icon: <IoMdTrash size={20} />,
            disabled: formState !== FORMSTATE.SHOWING,
            onClick: handleWindowDelete,
        },
        {
            label: "Mostrar resumen de transacciones",
            icon: <GrDocumentText size={18} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: handleShowSumary,
        },
        {
            label: "Imprimir el reporte de transacciones",
            icon: <IoMdPrint size={20} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: handleWindowPrint,
        },
        {
            label: "Buscar un registro existente",
            icon: <IoMdSearch size={21} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: handleWindowSearch,
        },
    ];

    return (
        <>
            <div style={styles.container}>
                <CoreWindowForm
                    icon={<LuWallet size={20} color="#fff" />}
                    title="Maestro Control de Caja"
                    color={COLOR_MAP.info}
                    buttons={actionButtons}
                >
                    <CoreGroup label="Datos del Movimiento">
                        <div style={styles.fieldGrid}>
                            <CoreText
                                label="No. Registro"
                                value={formData.id}
                                onChange={(event) => setFormData((previous) => ({
                                    ...previous,
                                    id: event?.target?.value ?? "",
                                }))}
                                width={"120px"}
                                disabled={true}
                            />
                            <CoreDate
                                label="Fecha"
                                value={formData.fecha}
                                onChange={(event) => setFormData((previous) => ({
                                    ...previous,
                                    fecha: event?.target?.value ?? "",
                                }))}
                                formState={formState}
                            />
                            <CoreSelect
                                label="Nro. Caja"
                                options={nroCajaOptions}
                                value={formData.nrocaja}
                                onChange={(event) => {
                                    const selectedValue = event?.target?.value ?? "";
                                    lastSelectedCajaRef.current = selectedValue;
                                    setFormData((previous) => ({
                                        ...previous,
                                        nrocaja: selectedValue,
                                    }));
                                }}
                                formState={formState}
                                width={"120px"}
                            />
                            <CoreSelect
                                label="Moneda"
                                value={formData.codtarj}
                                onChange={(event) => codTarjMonedasOnChange(event?.target?.value ?? "")}
                                options={codTarjMonedasOptions}
                                formState={formState}
                                width={"120px"}
                            />
                            <CoreNumber
                                label="Tasa"
                                value={formData.tasa}
                                onChange={(event) => setFormData((previous) => ({
                                    ...previous,
                                    tasa: event?.target?.value ?? "",
                                }))}
                                decimals={4}
                                ignoreFormState={true}
                                disabled={true}
                                width={"160px"}
                            />
                            <CoreText
                                label="Tipo Operacion"
                                value={formData.tipooper}
                                onChange={(event) => setFormData((previous) => ({
                                    ...previous,
                                    tipooper: event?.target?.value ?? "",
                                }))}
                                visible={false}
                            />
                            <CoreNumber
                                label="Tasa IGTF"
                                value={formData.tasaigtf}
                                onChange={(event) => setFormData((previous) => ({
                                    ...previous,
                                    tasaigtf: event?.target?.value ?? "",
                                }))}
                                visible={false}
                            />
                            <CoreNumber
                                label="TOTAL DOCUMENTO"
                                value={gridData.reduce((total, item) => {
                                    const itemMonto = parseFloat(item.monto);
                                    return total + (isNaN(itemMonto) ? 0 : itemMonto);
                                }, 0)}
                                decimals={2}
                                ignoreFormState={true}
                                disabled={true}
                                width={"190px"}
                                labelStyle={styles.totalDocumentoLabel}
                                inputStyle={styles.totalDocumentoInput}
                            />
                        </div>

                        <CoreVSep size={5} />

                        <div style={styles.fieldGrid}>
                            <CoreSuggest
                                ref={codProdSuggestRef}
                                label="Producto"
                                value={recordData.codprod}
                                options={productosOptions}
                                fieldId="codprod"
                                displayField="descrip"
                                filterFields="descrip,codprod,codbarra"
                                entryMode={ENTRY_MODE.UPPER}
                                onChange={(event) => {
                                    const nextCode = String(event?.target?.value ?? "");
                                    const selectedProduct = productosOptions.find((item) => {
                                        return String(getOptionFieldValue(item, "codprod") ?? "") === nextCode;
                                    });

                                    setRecordData((previous) => ({
                                        ...previous,
                                        codprod: nextCode,
                                        descrip: String(getOptionFieldValue(selectedProduct, "descrip") ?? ""),
                                        precio1: String(getOptionFieldValue(selectedProduct, "precio1bs") ?? ""),
                                        precio2: String(getOptionFieldValue(selectedProduct, "precio2bs") ?? ""),
                                        precio3: String(getOptionFieldValue(selectedProduct, "precio3bs") ?? ""),
                                    }));
                                }}
                                formState={formState}
                                width={"402px"}
                            />
                            <CoreSelect
                                label="T. Precio"
                                value={recordData.tipoprecio}
                                onChange={(event) => setRecordData((previous) => ({
                                    ...previous,
                                    tipoprecio: event?.target?.value ?? "",
                                }))}
                                options={tipoPrecioOptions}
                                formState={formState}
                                width={"120px"}
                            />
                            <CoreNumber
                                label="Cantidad"
                                value={recordData.cantidad}
                                onChange={(event) => setRecordData((previous) => ({
                                    ...previous,
                                    cantidad: event?.target?.value ?? "",
                                }))}
                                decimals={0}
                                formState={formState}
                                width={"120px"}
                            />
                            <CoreNumber
                                label="Monto"
                                value={recordData.monto}
                                onChange={(event) => setRecordData((previous) => ({
                                    ...previous,
                                    monto: event?.target?.value ?? "",
                                }))}
                                decimals={2}
                                formState={formState}
                                width={"130px"}
                            />
                            <div style={{ height: "50px", display: "flex", alignItems: "flex-end", gap: "8px" }}>
                                <CoreButton
                                    icon={<CgInsertAfterR />}
                                    label=""
                                    onClick={handleAddRecord}
                                    color={COLOR_MAP.success}
                                    formState={formState}
                                    width={'50px'}
                                />
                                <CoreButton
                                    icon={<BiX size={22} />}
                                    label=""
                                    onClick={handleCancelDetailEdit}
                                    color={COLOR_MAP.warning}
                                    formState={formState}
                                    disabled={!canCancelDetailEdit}
                                    width={'50px'}
                                />
                            </div>
                        </div>
                        <CoreVSep />
                        <div>
                            <CoreGrid
                                // label='' => No se muestra el encabezado del grid.
                                columns={gridColumns}
                                data={gridData}
                                rowDisplayCount={4}
                                editEnabled={formState === FORMSTATE.EDITING}
                                onRowEdit={onRowEditHandler}
                                deleteEnabled={formState === FORMSTATE.EDITING}
                                onRowDelete={onRowDeleteHandler}
                                disabled={formState !== FORMSTATE.EDITING}
                            />
                        </div>
                    </CoreGroup>
                </CoreWindowForm>
            </div>
            <ControlCajaBuscar
                key={modalKeys.buscar}
                open={isBuscarModalOpen}
                onClose={() => setIsBuscarModalOpen(false)}
                onSelectRecord={handleSelectedRecord}
                codTarjOptions={codTarjMonedasOptions}
                initialFilters={{
                    fecha: formData.fecha,
                    nrocaja: formData.nrocaja,
                    codtarj: formData.codtarj,
                }}
            />
            <ControlCajaResumen
                key={modalKeys.resumen}
                open={isResumenModalOpen}
                onClose={() => setIsResumenModalOpen(false)}
            />
            <ControlCajaReporte
                key={modalKeys.reporte}
                open={isReporteModalOpen}
                onClose={() => setIsReporteModalOpen(false)}
                codTarjOptions={codTarjMonedasOptions}
                productosOptions={productosOptions}
            />
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default ControlCaja;
