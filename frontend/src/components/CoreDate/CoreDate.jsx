import React, { useState, useRef, forwardRef, useImperativeHandle } from 'react';
import { FORMSTATE } from '../../util/constants';
import { focusElement, focusNextControl } from '../../util/focusNavigation';

const CoreDate = forwardRef(({
    label = 'Fecha',
    value = '',
    onChange,
    onKeyDown,
    onEnter,
    width = 'initial',
    visible = true,
    disabled = false,
    formState = FORMSTATE.NOSHOW,
    ignoreFormState = false,
}, ref) => {
    const [isFocused, setIsFocused] = useState(false);
    const inputRef = useRef(null);

    useImperativeHandle(ref, () => ({
        focus: () => {
            focusElement(inputRef.current, { selectText: false });
        },
    }));

    const isLabelNormalState = isFocused || (value && value.length > 0);

    const styles = {
        wrapper: {
            position: 'relative',
            paddingTop: '16px',
            display: visible ? undefined : 'none',
            width,
        },
        label: {
            position: 'absolute',
            left: '5px',
            top: '0px',
            color: '#aaa',
            fontSize: '12px',
            pointerEvents: 'none',
            backgroundColor: '#fff',
            borderRadius: '5px',
            padding: '0px 5px',
            fontWeight: 'normal',
        },
        input: {
            fontSize: '14px',
            color: '#666',
            padding: '8px 35px 8px 8px',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#ccc',
            borderRadius: '4px',
            outline: 'none',
            backgroundColor: '#fff',
            boxSizing: 'border-box',
            width,
            height: '36px',
            transition: 'border-color 0.2s',
        },
        inputFocused: {
            borderColor: '#4285F4',
            boxShadow: '0 0 5px rgba(66, 133, 244, 0.5)',
        },
        inputDisabled: {
            backgroundColor: '#fafafa',
            color: '#aaa',
        },
    };

    if (typeof width === 'number') {
        width = `${width}px`;
    }
    if (typeof width !== 'string') {
        width = 'initial';
    }

    // Lógica de habilitación/deshabilitación igual que CoreText
    let isDisabled = disabled;
    if (!ignoreFormState) {
        if (formState === FORMSTATE.NOSHOW || formState === FORMSTATE.SHOWING) {
            isDisabled = true;
        } else if (formState === FORMSTATE.EDITING) {
            isDisabled = disabled;
        }
    }

    const handleFocus = () => {
        setIsFocused(true);
    };

    const handleBlur = () => {
        setIsFocused(false);
    };

    const handleKeyDown = (event) => {
        if (typeof onKeyDown === 'function') {
            onKeyDown(event, { value: String(value ?? '') });
        }

        if (event.key !== 'Enter' || isDisabled) {
            return;
        }

        event.preventDefault();

        const shouldMoveFocus = typeof onEnter === 'function'
            ? onEnter(event, { value: String(value ?? '') }) !== false
            : true;

        if (!shouldMoveFocus) {
            requestAnimationFrame(() => {
                focusElement(inputRef.current, { selectText: false });
            });
            return;
        }

        requestAnimationFrame(() => {
            focusNextControl(inputRef.current, { selectText: false });
        });
    };

    return (
        <div style={styles.wrapper}>
            <label style={styles.label}>
                {label}
            </label>
            <input
                ref={inputRef}
                type="date"
                value={value}
                onChange={onChange}
                onFocus={handleFocus}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                style={{
                    ...styles.input,
                    ...(isFocused ? styles.inputFocused : undefined),
                    ...(isDisabled ? styles.inputDisabled : undefined),
                }}
                disabled={isDisabled}
            />
        </div>
    );
});

export default CoreDate;
