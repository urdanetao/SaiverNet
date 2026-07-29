import { useState, useEffect } from "react";
import { CoreModal, CoreGrid, CoreButton, CoreGroup, CoreNumber, CoreHSep } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";

const DuasFianzasResumenDuaModal = ({ open, onClose, filters }) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [data, setData] = useState([]);
    const [totals, setTotals] = useState({
        totalFianza: 0,
        totalFacturado: 0,
        totalSaldoFianza: 0,
        totalEntradas: 0,
        totalSalidas: 0,
        totalSaldo: 0
    });

    const columns = [
        { fieldName: 'dua', label: 'No. DUA', width: '70px' },
        { fieldName: 'codprod', label: 'CODIGO', width: '90px' },
        { fieldName: 'descrip', label: 'DESCRIPCION', width: '290px' },
        { fieldName: 'fianza', label: 'FIANZA', type: 'number', decimals: 2, align: 'right', width: '110px' },
        { fieldName: 'facturado', label: 'FACTURADO', type: 'number', decimals: 2, align: 'right', width: '110px' },
        { fieldName: 'saldofianza', label: 'SALDO FIANZA', type: 'number', decimals: 2, align: 'right', width: '110px' },
        { fieldName: 'entradas', label: 'ENTRADA UNID.', type: 'number', decimals: 0, align: 'right', width: '100px' },
        { fieldName: 'salidas', label: 'SALIDA UNID.', type: 'number', decimals: 0, align: 'right', width: '100px' },
        { fieldName: 'saldo', label: 'SALDO UNID.', type: 'number', decimals: 0, align: 'right', width: '100px' },
    ];

    useEffect(() => {
        if (open) {
            if (!filters.numeroDua) {
                alert("Debe ingresar un Número de DUA para ver su resumen.");
                onClose();
                return;
            }
            loadData();
        } else {
            setData([]);
            setTotals({
                totalFianza: 0,
                totalFacturado: 0,
                totalSaldoFianza: 0,
                totalEntradas: 0,
                totalSalidas: 0,
                totalSaldo: 0
            });
        }
    }, [open]);

    const loadData = async () => {
        try {
            const params = {
                tipo: '3',
                desde: filters.desde || '',
                hasta: filters.hasta || '',
                numeroDua: filters.numeroDua || ''
            };
            const response = await fetchData("saintCargaInfoDua", params);
            if (response?.status) {
                const resData = response.data || [];
                setData(resData);

                let fianza = 0, facturado = 0, entradas = 0, salidas = 0;
                resData.forEach(item => {
                    fianza += parseFloat(item.fianza || 0);
                    facturado += parseFloat(item.facturado || 0);
                    entradas += parseInt(item.entradas || 0);
                    salidas += parseInt(item.salidas || 0);
                });

                setTotals({
                    totalFianza: fianza,
                    totalFacturado: facturado,
                    totalSaldoFianza: fianza - facturado,
                    totalEntradas: entradas,
                    totalSalidas: salidas,
                    totalSaldo: entradas - salidas
                });
            }
        } catch (error) {
            console.error("Error al cargar resumen:", error);
            setData([]);
        }
    };

    return (
        <CoreModal open={open} onClose={onClose} title="Resumen de Saldos por Número de DUA" width="1150px">
            <CoreGrid
                label={`Resumen de Saldos por Número de DUA: ${filters.numeroDua}`}
                columns={columns}
                data={data}
                rowDisplayCount={8}
            />

            <div style={{ marginTop: '20px' }}>
                <CoreGroup label="Totales">
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                        <CoreNumber label="Total Fianza" value={totals.totalFianza} readOnly />
                        <CoreNumber label="Total Facturado" value={totals.totalFacturado} readOnly />
                        <CoreNumber label="Total Saldo Fianza" value={totals.totalSaldoFianza} readOnly />
                        <CoreNumber label="Total Entradas" value={totals.totalEntradas} decimals={0} readOnly />
                        <CoreNumber label="Total Salidas" value={totals.totalSalidas} decimals={0} readOnly />
                        <CoreNumber label="Total Saldo" value={totals.totalSaldo} decimals={0} readOnly />
                    </div>
                </CoreGroup>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
                <CoreButton label="Cerrar" icon="fas fa-times" onClick={onClose} color="light" ignoreFormState />
            </div>

            <BackdropLoader />
            <ErrorModal />
        </CoreModal>
    );
};

export default DuasFianzasResumenDuaModal;
