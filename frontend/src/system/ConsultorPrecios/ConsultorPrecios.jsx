
import { COLOR_MAP, ENTRY_MODE } from "../../util/constants";
import { CoreWindow, CoreGroup, CoreSuggest, CoreVSep, CoreLabel, CoreText, CoreButton } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { useEffect, useMemo, useState } from "react";
import { useToast } from "../../hooks/Toast";
import { MdContentCopy } from "react-icons/md";

// Estilos.
const consultorPreciosStyles = {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
};

const buttonContainerStyles = {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: '20px',
};

const preciosYTasasStyles = {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginTop: '10px',
};

const priceGridTemplate = 'repeat(5, minmax(125px, 1fr))';

const priceHeaderGridStyles = {
    display: 'grid',
    gridTemplateColumns: priceGridTemplate,
    gap: '15px',
    alignItems: 'start',
};

const priceHeaderCellStyles = {
    minWidth: 0,
    padding: '6px 8px',
    borderRadius: '8px',
};

const priceHeaderCellIgtfStyles = {
    background: 'linear-gradient(180deg, #f4f9ff 0%, #eaf3ff 100%)',
    border: '1px solid #c7dcff',
    boxShadow: '0 3px 10px rgba(30, 79, 136, 0.16)',
};

const priceColumnHeaderStyles = {
    fontSize: '12px',
    color: '#2b5f95',
    fontWeight: '700',
    textAlign: 'left',
    marginBottom: '2px',
};

const priceColumnHeaderIgtfStyles = {
    color: '#16467a',
};

const priceRowWrapperStyles = {
    borderRadius: '8px',
    padding: '4px 6px',
};

const priceRowPrimaryWrapperStyles = {
    background: 'linear-gradient(180deg, #f7fbff 0%, #eff6ff 100%)',
    border: '1px solid #d2e2f9',
    boxShadow: '0 2px 8px rgba(30, 79, 136, 0.12)',
};

const priceRowGridStyles = {
    display: 'grid',
    gridTemplateColumns: priceGridTemplate,
    gap: '15px',
    alignItems: 'center',
};

const priceValueCellStyles = {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    minHeight: '30px',
    textAlign: 'right',
    padding: '0 8px',
    borderRadius: '8px',
};

const priceValueCellIgtfStyles = {
    background: 'linear-gradient(180deg, #f4f9ff 0%, #eaf3ff 100%)',
    border: '1px solid #c7dcff',
    boxShadow: '0 3px 10px rgba(30, 79, 136, 0.16)',
    fontWeight: '700',
};

const getFieldValue = (item, fieldName) => {
    if (!item || typeof item !== 'object' || !fieldName) {
        return undefined;
    }

    if (Object.prototype.hasOwnProperty.call(item, fieldName)) {
        return item[fieldName];
    }

    const normalizedField = String(fieldName).toLowerCase();
    const matchedKey = Object.keys(item).find((key) => String(key).toLowerCase() === normalizedField);
    return matchedKey ? item[matchedKey] : undefined;
};

const toNumber = (value) => {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : 0;
    }

    if (typeof value === 'string') {
        const raw = value.replace(/\s+/g, '');
        const hasComma = raw.includes(',');
        const hasDot = raw.includes('.');
        let normalized = raw;

        if (hasComma && hasDot) {
            // Si ambos existen, el último separador se asume decimal.
            if (raw.lastIndexOf('.') > raw.lastIndexOf(',')) {
                normalized = raw.replace(/,/g, '');
            } else {
                normalized = raw.replace(/\./g, '').replace(',', '.');
            }
        } else if (hasComma) {
            normalized = raw.replace(',', '.');
        }

        const parsed = Number(normalized);
        return Number.isFinite(parsed) ? parsed : 0;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

const formatAmount = (value) => {
    const numericValue = toNumber(value);
    const sign = numericValue < 0 ? '-' : '';
    const [integerPart, decimalPart] = Math.abs(numericValue).toFixed(2).split('.');
    const integerWithThousands = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${sign}${integerWithThousands}.${decimalPart}`;
};

const PRICE_COLUMNS = [
    { title: 'Bolívares (Bs.)', fields: ['precio1bs', 'precio2bs', 'precio3bs'] },
    { title: 'Pesos (COP)', fields: ['precio1col', 'precio2col', 'precio3col'] },
    { title: 'Pesos + IGTF', fields: ['precio1coligtf', 'precio2coligtf', 'precio3coligtf'] },
    { title: 'Dólares', fields: ['precio1usd', 'precio2usd', 'precio3usd'] },
    { title: 'Dólares + IGTF', fields: ['precio1usdigtf', 'precio2usdigtf', 'precio3usdigtf'] },
];

const PRICE_ROW_INDEXES = [0, 1, 2];

const copyTextToClipboard = async (text) => {
    const normalizedText = String(text ?? "").trim();
    if (!normalizedText) {
        return false;
    }

    if (navigator?.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(normalizedText);
            return true;
        } catch {
            // Continua al fallback de execCommand si el navegador bloquea clipboard API.
        }
    }

    const helper = document.createElement("textarea");
    helper.value = normalizedText;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    helper.style.pointerEvents = "none";
    helper.style.left = "-9999px";

    document.body.appendChild(helper);
    helper.select();

    const copied = document.execCommand("copy");
    document.body.removeChild(helper);
    return Boolean(copied);
};

const ConsultorPrecios = () => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [codprod, setCodprod] = useState("");
    const [productosOptions, setProductosOptions] = useState([]);

    // Funcion para cargar los productos.
    const productosLoad = async () => {
        try {
            const response = await fetchData("saintProductosLoad", {});
            if (!response?.status) {
                setCodprod("");
                return;
            }
            setProductosOptions(response.data);
        } catch {
            setProductosOptions([]);
            // El hook ya gestiona toast y modal de error.
        }
    }

    // Carga todos los productos de la tabla cuando se monta el componente.
    useEffect(() => {
        productosLoad();
    }, []);

    const selectedProduct = useMemo(() => {
        if (!codprod) {
            return null;
        }

        return productosOptions.find((item) => {
            const itemCode = getFieldValue(item, 'codprod');
            return String(itemCode ?? '') === String(codprod);
        }) || null;
    }, [productosOptions, codprod]);

    const handleCopyCode = async () => {
        const productCode = String(codprod ?? "").trim();
        if (!productCode) {
            showToast("No hay codigo de producto para copiar.", "warning");
            return;
        }

        const copied = await copyTextToClipboard(productCode);
        if (copied) {
            showToast("Codigo de producto copiado al portapapeles.", "success");
            return;
        }

        showToast("No se pudo copiar el codigo de producto.", "error");
    };

    return (
        <>
            <div className="consultor-precios" style={consultorPreciosStyles}>
                <CoreWindow title="Consultor de Precios">
                    <CoreGroup label="Filtros">
                        <div style={{ height: '50px', display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
                            <CoreText
                                label='Codigo'
                                value={codprod}
                                width={150}
                                ignoreFormState={true}
                                disabled={true}
                            />
                            <CoreButton
                                icon={<MdContentCopy />}
                                label=''
                                color={COLOR_MAP.info}
                                width={50}
                                disabled={!codprod}
                                ignoreFormState={true}
                                onClick={handleCopyCode}

                            />
                            <CoreSuggest
                                label="Codigo o descripción del producto"
                                value={codprod}
                                options={productosOptions}
                                fieldId="codprod"
                                displayField="descrip"
                                filterFields="descrip,codprod,codbarra"
                                entryMode={ENTRY_MODE.UPPER}
                                onChange={(event) => setCodprod(event?.target?.value ?? "")}
                                onEnter={() => false}
                                ignoreFormState={true}
                                width={"100%"}
                            />
                        </div>
                    </CoreGroup>
                    <CoreVSep size={10} />
                    <CoreGroup label="Precios y Tasas">
                        <div style={preciosYTasasStyles}>
                            <div style={priceHeaderGridStyles}>
                                {PRICE_COLUMNS.map((column, columnIndex) => {
                                    const isIgtfColumn = columnIndex === 2 || columnIndex === 4;
                                    return (
                                        <div
                                            key={column.title}
                                            style={{
                                                ...priceHeaderCellStyles,
                                                ...(isIgtfColumn ? priceHeaderCellIgtfStyles : {}),
                                            }}
                                        >
                                            <div
                                                style={{
                                                    ...priceColumnHeaderStyles,
                                                    ...(isIgtfColumn ? priceColumnHeaderIgtfStyles : {}),
                                                }}
                                            >
                                                {column.title}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {PRICE_ROW_INDEXES.map((rowIndex) => {
                                const isPrimaryPriceRow = rowIndex === 0;
                                return (
                                    <div
                                        key={`price-row-${rowIndex}`}
                                        style={{
                                            ...priceRowWrapperStyles,
                                            ...(isPrimaryPriceRow ? priceRowPrimaryWrapperStyles : {}),
                                        }}
                                    >
                                        <div style={priceRowGridStyles}>
                                            {PRICE_COLUMNS.map((column, columnIndex) => {
                                                const isIgtfColumn = columnIndex === 2 || columnIndex === 4;
                                                const numberColor = isIgtfColumn ? '#0b4a7d' : '#2d5f90';
                                                const numberSize = isIgtfColumn ? 18 : 15;
                                                const fieldName = column.fields[rowIndex];
                                                const rawValue = selectedProduct ? getFieldValue(selectedProduct, fieldName) : 0;

                                                return (
                                                    <div
                                                        key={`${column.title}-${fieldName}`}
                                                        style={{
                                                            ...priceValueCellStyles,
                                                            ...(isIgtfColumn ? priceValueCellIgtfStyles : {}),
                                                        }}
                                                    >
                                                        <CoreLabel
                                                            text={formatAmount(rawValue)}
                                                            color={numberColor}
                                                            size={numberSize}
                                                        />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </CoreGroup>
                </CoreWindow>
            </div>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
}

export default ConsultorPrecios;
