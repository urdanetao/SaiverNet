import React, { useEffect, useRef, useState } from 'react';
import { RxCross2 } from 'react-icons/rx';

const styles = {
    coreTabsContainer: {
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        minHeight: 0,
    },
    coreTabsList: {
        display: 'flex',
        overflowX: 'auto',
        overflowY: 'hidden',
        borderBottom: '1px solid #e0e0e0',
        background: '#fafbfc',
        padding: '0 4px',
        scrollbarWidth: 'thin',
        minHeight: '36px',
    },
    coreTab: {
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        height: '36px',
        cursor: 'pointer',
        border: 'none',
        background: 'none',
        fontSize: '15px',
        color: '#444',
        borderRadius: '6px 6px 0 0',
        marginRight: '2px',
        transition: 'background-color 0.15s',
        position: 'relative',
        userSelect: 'none',
        borderBottom: '2px solid transparent',
    },
    coreTabActive: {
        background: '#fff',
        color: '#1976d2',
        borderBottom: '2px solid #1976d2',
        zIndex: 1,
    },
    coreTabClose: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '20px',
        height: '20px',
        marginLeft: '8px',
        borderRadius: '50%',
        cursor: 'pointer',
        transition: 'background-color 0.2s',
        position: 'relative',
    },
    coreTabCloseHover: {
        backgroundColor: '#ddd',
    },
    coreTabCloseIcon: {
        color: '#888',
        fontSize: '14px',
        pointerEvents: 'none',
        width: '16px',
        height: '16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    coreTabsContent: {
        flex: '1 1 0',
        minHeight: 0,
        position: 'relative',
        background: '#fff',
        overflow: 'hidden',
        borderRadius: '0 0 6px 6px',
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.02)',
    },
    coreTabLabel: {
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        maxWidth: '120px',
        minWidth: '40px',
        display: 'inline-block',
    },
    coreTabPanel: {
        width: '100%',
        display: 'block',
        minHeight: '100%',
    },
    coreTabContent: {
        width: '100%',
        height: '100%',
        padding: '20px',
        overflow: 'auto',
    },
};

export function CoreTabs({ tabs = [], className, contentHeight, onCloseTab }) {
    const [activeIndex, setActiveIndex] = useState(0);
    const [hoveredCloseIndex, setHoveredCloseIndex] = useState(null);
    const tabListRef = useRef(null);
    const previousLengthRef = useRef(tabs.length);

    const resolvedContentHeight = typeof contentHeight === 'number'
        ? `${contentHeight}px`
        : contentHeight;

    useEffect(() => {
        if (tabs.length === 0) {
            setActiveIndex(0);
            previousLengthRef.current = 0;
            return;
        }

        if (tabs.length > previousLengthRef.current) {
            setActiveIndex(tabs.length - 1);
        } else if (activeIndex > tabs.length - 1) {
            setActiveIndex(tabs.length - 1);
        }

        previousLengthRef.current = tabs.length;
    }, [tabs, activeIndex]);

    const handleTabClick = (idx) => {
        setActiveIndex(idx);
    };

    const handleClose = (event, idx) => {
        event.stopPropagation();

        const tab = tabs[idx];
        if (!tab?.closable) {
            return;
        }

        if (typeof onCloseTab === 'function') {
            onCloseTab(tab.key, tab, idx);
        }

        setActiveIndex((prevActiveIndex) => {
            if (idx < prevActiveIndex) {
                return prevActiveIndex - 1;
            }
            if (idx === prevActiveIndex) {
                return idx === 0 ? 0 : idx - 1;
            }
            return prevActiveIndex;
        });
    };

    return (
        <div
            className={className}
            style={{
                ...styles.coreTabsContainer,
            }}
        >
            <div className="core-tabs-list" ref={tabListRef} style={styles.coreTabsList}>
                {tabs.map((tab, idx) => (
                    <div
                        key={tab.key || idx}
                        className={`core-tab${activeIndex === idx ? ' active' : ''}`}
                        onClick={() => handleTabClick(idx)}
                        title={tab.label}
                        style={{
                            ...styles.coreTab,
                            ...(activeIndex === idx ? styles.coreTabActive : {}),
                        }}
                    >
                        <span className="core-tab-label" style={styles.coreTabLabel}>{tab.label}</span>
                        {tab.closable && (
                            <span
                                className="core-tab-close"
                                onClick={(event) => handleClose(event, idx)}
                                onMouseEnter={() => setHoveredCloseIndex(idx)}
                                onMouseLeave={() => setHoveredCloseIndex(null)}
                                tabIndex={-1}
                                aria-label="Cerrar pestaña"
                                style={{
                                    ...styles.coreTabClose,
                                    ...(hoveredCloseIndex === idx ? styles.coreTabCloseHover : {}),
                                }}
                            >
                                <RxCross2 className="core-tab-close-icon" style={styles.coreTabCloseIcon} />
                            </span>
                        )}
                    </div>
                ))}
            </div>
            <div
                className="core-tabs-content"
                style={{
                    ...styles.coreTabsContent,
                    ...(resolvedContentHeight
                        ? { height: resolvedContentHeight, flex: '0 0 auto' }
                        : {}),
                }}
            >
                {tabs.map((tab, idx) => (
                    <div
                        key={tab.key || idx}
                        className="core-tab-panel"
                        style={{
                            ...styles.coreTabPanel,
                            display: activeIndex === idx ? 'block' : 'none',
                            height: '100%',
                        }}
                    >
                        <div style={styles.coreTabContent}>
                            {React.isValidElement(tab.children)
                                ? React.cloneElement(tab.children, { _tabActive: activeIndex === idx })
                                : tab.children}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default CoreTabs;
