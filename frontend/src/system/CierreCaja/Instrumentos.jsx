
import { useEffect, useRef, useMemo, useState } from 'react';
import { BiSave, BiX } from 'react-icons/bi';
import { IoMdAdd } from "react-icons/io";
import { TbListDetails } from 'react-icons/tb';
import { COLOR_MAP, FORMSTATE, ENTRY_MODE } from '../../util/constants';
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { FaRegTrashAlt } from "react-icons/fa";
import { IoExitOutline, IoSearch } from "react-icons/io5";
import { FaRegEdit } from "react-icons/fa";
import {
    CoreModal,
    CoreWindowForm,
    CoreGroup,
    CoreText,
    CoreSelect,
    CoreSearch,
    showConfirm,
} from '../../components';

const createInitialFormData = () => ({
    id: '',
    descripcion: '',
    codtarj: '',
});

const Instrumentos = ({ open = false, onClose }) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [formData, setFormData] = useState(createInitialFormData);
    const backupData = useRef({});
    const [formState, setFormState] = useState(FORMSTATE.NOSHOW);
    const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
    const [shouldRefreshOnClose, setShouldRefreshOnClose] = useState(false);

    const searchColumns = useMemo(() => ([
        {
            title: 'ID',
            field: 'id',
            align: 'left',
            width: '80px',
            hidden: true,
        },
        {
            title: 'DESCRIPCION',
            field: 'descripcion',
            align: 'left',
            width: '360px',
            hidden: false,
        },
        {
            title: 'ASOCIADO A',
            field: 'codtarj',
            align: 'left',
            width: '220px',
            hidden: false,
        },
    ]), []);

    useEffect(() => {
        if (open) {
            setFormData(createInitialFormData());
            setIsSearchModalOpen(false);
            setShouldRefreshOnClose(false);
        }
    }, [open]);

    // Opciones para codtarj.
    const [codTarjMonedasOptions, setCodTarjMonedasOptions] = useState([]);

    // Carga las opciones de codtarj.
    useEffect(() => {
        const fetchCodTarh = async () => {
            const result = await fetchData("saintLoadMediosPago", {});
            if (result.status) {
                setCodTarjMonedasOptions(result.data.map((item) => ({
                    value: item.codtarj,
                    label: item.codtarj,
                })));
            }
        }
        fetchCodTarh();
    }, []);

    const closeModal = () => {
        if (typeof onClose === 'function') {
            onClose(shouldRefreshOnClose);
        }
    };

    // Manejador de nuevo.
    const handleNew = () => {
        backupData.current = formData;
        setFormData(createInitialFormData());
        setFormState(FORMSTATE.EDITING);
    };

    // Manejador para editar.
    const handleEdit = () => {
        backupData.current = formData;
        setFormState(FORMSTATE.EDITING);
    };

    // Manejador de guardar.
    const handleSave = async () => {
        const params = formData;
        const response = await fetchData("instrumentosSave", params);
        if (response?.status !== true) {
            return;
        }

        setFormData((previous) => ({ ...previous, ...response.data }));
        setFormState(FORMSTATE.SHOWING);
        setShouldRefreshOnClose(true);
    };

    // Manejador de cancelar.
    const handleCancel = () => {
        // Restaura los datos del respaldo.
        setFormData(backupData.current);
        setFormState(backupData.current.id === '' ? FORMSTATE.NOSHOW : FORMSTATE.SHOWING);
    };

    // Manejador del boton eliminar.
    const executeDelete = async () => {
        const params = formData;
        const response = await fetchData("instrumentosDelete", params);
        if (response?.status !== true) {
            return;
        }

        setFormData(createInitialFormData());
        setFormState(FORMSTATE.NOSHOW);
        setShouldRefreshOnClose(true);
    };

    // Manejador del boton eliminar.
    const handleDelete = () => {
        if (String(formData?.id ?? '').trim() === '') {
            return;
        }

        showConfirm({
            icon: <FaRegTrashAlt size={16} />,
            text: formData?.descripcion
                ? `Se eliminara el instrumento ${formData.descripcion}. Desea continuar?`
                : 'Se eliminara el instrumento seleccionado. Desea continuar?',
            okLabel: 'Eliminar',
            cancelLabel: 'Cancelar',
            okAction: executeDelete,
            color: COLOR_MAP.error,
        });
    }

    // Manejador del boton buscar.
    const handleSearch = () => {
        setIsSearchModalOpen(true);
    }

    // Manejador para seleccionar registro desde CoreSearch.
    const handleSearchSelect = (selectedId, selectedRow) => {
        if (!selectedRow) {
            return;
        }

        const nextFormData = {
            id: selectedId ?? selectedRow.id ?? '',
            descripcion: selectedRow.descripcion ?? '',
            codtarj: selectedRow.codtarj ?? '',
        };

        setFormData(nextFormData);
        backupData.current = nextFormData;
        setFormState(FORMSTATE.SHOWING);
        setIsSearchModalOpen(false);
    };

    const actionButtons = [
        {
            key: 'new',
            label: 'Nuevo',
            icon: <IoMdAdd size={22} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: handleNew,
        },
        {
            key: 'edit',
            label: 'Editar',
            icon: <FaRegEdit size={18} />,
            disabled: formState !== FORMSTATE.SHOWING,
            onClick: handleEdit,
        },
        {
            key: 'save',
            label: 'Guardar',
            icon: <BiSave size={20} />,
            disabled: formState !== FORMSTATE.EDITING,
            onClick: handleSave,
        },
        {
            key: 'cancel',
            label: 'Cancelar',
            icon: <BiX size={24} />,
            disabled: formState !== FORMSTATE.EDITING,
            onClick: handleCancel,
        },
        {
            key: 'delete',
            label: 'Eliminar',
            icon: <FaRegTrashAlt size={16} />,
            disabled: formState !== FORMSTATE.SHOWING,
            onClick: handleDelete,
        },
        {
            key: 'search',
            label: 'Buscar',
            icon: <IoSearch size={20} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: handleSearch,
        },
        {
            key: 'exit',
            label: 'Salir',
            icon: <IoExitOutline size={20} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: closeModal,
        }
    ];

    return (
        <>
            <CoreModal
                open={open}
                onClose={closeModal}
                closeOnOverlayClick={false}
                closeOnEscape={false}
                ariaLabel="Instrumentos"
            >
                <CoreWindowForm
                    icon={<TbListDetails size={20} />}
                    title="Catalogo de Instrumentos"
                    color={COLOR_MAP.notify}
                    buttons={actionButtons}
                >
                    <CoreGroup label="Instrumentos de Pago">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                            <CoreText
                                label="Id"
                                value={formData.id}
                                width="120px"
                                visible={false}
                            />
                            <CoreText
                                label="Descripcion"
                                value={formData.descripcion}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    descripcion: event?.target?.value ?? '',
                                }))}
                                entryMode={ENTRY_MODE.UPPER}
                                formState={formState}
                                width="360px"
                            />
                            <CoreSelect
                                label="Asociado a"
                                options={codTarjMonedasOptions}
                                value={formData.codtarj}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    codtarj: event?.target?.value ?? '',
                                }))}
                                formState={formState}
                                width="200px"
                            />
                        </div>
                    </CoreGroup>
                </CoreWindowForm>

                <CoreSearch
                    open={isSearchModalOpen}
                    onClose={() => setIsSearchModalOpen(false)}
                    onSelect={handleSearchSelect}
                    title="Buscar Instrumento"
                    columns={searchColumns}
                    returnField="id"
                    apiFunctionName="instrumentosLoad"
                    preloadData={true}
                />
            </CoreModal>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default Instrumentos;


