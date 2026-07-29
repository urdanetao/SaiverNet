
import { useEffect, useRef, useState } from 'react';
import { BiSave, BiX } from 'react-icons/bi';
import { FaRegEdit, FaBuilding } from 'react-icons/fa';
import { COLOR_MAP, ENTRY_MODE, FORMSTATE } from '../../util/constants';
import useLazyFetch from '../../hooks/useLazyFetch/useLazyFetch';
import {
    CoreGroup,
    CoreText,
    CoreTextArea,
    CoreVSep,
    CoreWindowForm,
} from '../../components';

const createInitialFormData = () => ({
    id: '',
    rif: '',
    nombre: '',
    direccion: '',
    telefono1: '',
    telefono2: '',
    email: '',
});

const Empresa = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [formData, setFormData] = useState(createInitialFormData);
    const backupData = useRef({});
    const [formState, setFormState] = useState(FORMSTATE.NOSHOW);

    useEffect(() => {
        const loadEmpresa = async () => {
            const response = await fetchData('empresaLoad', {});
            if (response?.status !== true) {
                return;
            }

            const raw = response.data;
            const empresa = Array.isArray(raw) ? raw[0] : raw;
            if (empresa && empresa.id) {
                const nextFormData = {
                    id: empresa.id ?? '',
                    rif: empresa.rif ?? '',
                    nombre: empresa.nombre ?? '',
                    direccion: empresa.direccion ?? '',
                    telefono1: empresa.telefono1 ?? '',
                    telefono2: empresa.telefono2 ?? '',
                    email: empresa.email ?? '',
                };
                setFormData(nextFormData);
                backupData.current = nextFormData;
                setFormState(FORMSTATE.SHOWING);
            }
        };

        loadEmpresa();
    }, []);

    const handleEdit = () => {
        backupData.current = formData;
        setFormState(FORMSTATE.EDITING);
    };

    const handleSave = async () => {
        const params = formData;

        const response = await fetchData('empresaSave', params);
        if (response?.status !== true) {
            return;
        }

        setFormData((previous) => ({
            ...previous,
            ...response.data,
        }));
        setFormState(FORMSTATE.SHOWING);
    };

    const handleCancel = () => {
        setFormData({ ...backupData.current });
        setFormState(FORMSTATE.SHOWING);
    };

    const actionButtons = [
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
    ];

    return (
        <>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
                <CoreWindowForm
                    icon={<FaBuilding size={20} />}
                    title="Catalogo de Empresa"
                    buttons={actionButtons}
                >
                    <CoreGroup label="Empresa">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px' }}>
                            <CoreText
                                label="Id"
                                value={formData.id}
                                width="80px"
                                visible={false}
                            />
                            <CoreText
                                label="RIF"
                                value={formData.rif}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    rif: event?.target?.value ?? '',
                                }))}
                                entryMode={ENTRY_MODE.UPPER}
                                formState={formState}
                                width="120px"
                            />
                            <CoreText
                                label="Nombre"
                                value={formData.nombre}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    nombre: event?.target?.value ?? '',
                                }))}
                                entryMode={ENTRY_MODE.UPPER}
                                formState={formState}
                                width="330px"
                            />
                        </div>
                        <CoreVSep size={5} />
                        <div>
                            <CoreTextArea
                                label="Direccion"
                                value={formData.direccion}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    direccion: event?.target?.value ?? '',
                                }))}
                                entryMode={ENTRY_MODE.UPPER}
                                formState={formState}
                                width="460px"
                            />
                        </div>
                        <CoreVSep size={5} />
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px' }}>
                            <CoreText
                                label="Telefono 1"
                                value={formData.telefono1}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    telefono1: event?.target?.value ?? '',
                                }))}
                                formState={formState}
                                width="180px"
                            />
                            <CoreText
                                label="Telefono 2"
                                value={formData.telefono2}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    telefono2: event?.target?.value ?? '',
                                }))}
                                formState={formState}
                                width="180px"
                            />
                        </div>
                        <CoreVSep size={5} />
                        <CoreText
                            label="Email"
                            value={formData.email}
                            onChange={(event) => setFormData((prev) => ({
                                ...prev,
                                email: event?.target?.value ?? '',
                            }))}
                            formState={formState}
                            width="460px"
                        />
                    </CoreGroup>
                </CoreWindowForm>
            </div>

            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default Empresa;
