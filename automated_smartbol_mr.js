/*********************************************************************************************
* Copyright © 2025/26, Oracle and/or its LST Counsaltacy Pvt. Ltd., All rights reserved.
*
* Name:            (automated_smart_bol_mr.js)
*
* Version:         2.1  -   12-Dec-2025  -   RS.     -   Initial development.
*
* Author:          LST Counsaltacy Pvt. Ltd
*
* Purpose:         
*
* Script:          customscript_automated_smartbol_mr
* Deploy:          customdeploy_automated_smartbol_mr
* 
* Libraries:       
*
*********************************************************************************************/
/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 * @NModuleScope Public
 */
define(['N/record', 'N/runtime' ,'N/https', 'N/log', 'N/config', 'N/format', 'N/search'], (record, runtime, https, log, config, format, search) => {

    var strDebugTitle = "automated_smartbol_mr";

    /**
     * @param {Object} context - The input context object.
     * @returns {Array} 
     */
    const getInputData = (context) => {
        strDebugTitle = "automated_smartbol_mr (getInputData)";
        
        try {
            // var nUserObj = runtime.getCurrentUser();
            // var nCurrentUserId = nUserObj.id;
            // var nUserId = nUserObj.id;
            // var nUserRoleId = nUserObj.role;
            // var nUserName = nUserObj.name;
            // var nAccountID = runtime.accountId;
            var scriptObj = runtime.getCurrentScript();
            var strSelectedJSON = scriptObj.getParameter({ name: 'custscript_smartbol_data' }) || '[]';
            var actionType = scriptObj.getParameter({ name: 'custscript_smartbol_mode' }) || '';
            log.debug({ title: strDebugTitle + ' - getInputData', details: 'strSelectedJSON : ' + strSelectedJSON + ' || actionType : ' + actionType });

            if (strSelectedJSON.length > 0)
            {
                var parsedData = JSON.parse(strSelectedJSON);
                return parsedData;
            }
            
        
          
        } catch (err) {
            log.error({ title: strDebugTitle + ' - getInputData', details: err.message });
        }
    };

    /**
     * @param {Object} context - The map context object.
     */
    const map = (context) => {
        strDebugTitle = "automated_smartbol_mr (map)";

        try {
            var nUserObj = runtime.getCurrentUser();
            var scriptObj = runtime.getCurrentScript();
            var nCurrentUserId = nUserObj.id;
            var nUserId = nUserObj.id;
            var nUserRoleId = nUserObj.role;
            var nUserName = nUserObj.name;
            var nAccountID = runtime.accountId


            
            var entry = JSON.parse(context.value);
            log.debug({ title: strDebugTitle + ' - map', details: 'Processing entry: ' + JSON.stringify(entry) });
            
            var nRecID = entry.internalId;
            var nRecType = entry.transactionType;
            log.debug({ title: strDebugTitle + ' - map', details: 'internalId: ' + nRecID + ', transactionType: ' + nRecType });

            if (isThereValue(nRecID) && isThereValue(nRecType)) {
                recordName = (nRecType === "itemfulfillment") ? "fulfill" : (nRecType === "salesorder") ? "salesord" : "";
            }
            var nSmartBOLIntegrationSetupDetails = getSmartBOLIntegrationSetupDetails();
            log.debug({title : strDebugTitle, details : "nSmartBOLIntegrationSetupDetails [resFlg] : "+nSmartBOLIntegrationSetupDetails.resFlg });

            if((isThereValue(nSmartBOLIntegrationSetupDetails["smartbol_account_type"])) && (isThereValue(nSmartBOLIntegrationSetupDetails["smartbol_integration_sid"])) && (isThereValue(nSmartBOLIntegrationSetupDetails["smartbol_integration_key"])) )
            {
                var BASE_URI = "https://api.smartbol.com";
                var SB_BASE_URI = "https://sandbox.smartbol.com";
                var REQUEST_URI = "/apiext/v1/shipmentupload/";
                var nTranLink = "https://app.smartbol.com";
                if(Object.keys(nSmartBOLIntegrationSetupDetails[`smartbol_${recordName}_shipment_upload_fields`]).length > 0)
                {
                    if(nSmartBOLIntegrationSetupDetails["smartbol_account_type"] == "1") { //Production
                        REQUEST_URI = BASE_URI+REQUEST_URI;
                    } else if(nSmartBOLIntegrationSetupDetails["smartbol_account_type"] == "2") { //Sandbox
                        REQUEST_URI = SB_BASE_URI+REQUEST_URI;
                        nTranLink = SB_BASE_URI;
                    }

                    var nHeaders = new Array();
                    if(nAccountID == "TSTDRV1423092" && (nUserId == "52" || nUserId == "23092"))
                    {
                        nHeaders["Sid"] = "_05CIYTLXE4F5QYRKQXU4"; 
                        nHeaders["key"] = "WJ5C9CJLNK9PAMNDP9QKKNHAIWC237TDR";
                        REQUEST_URI = SB_BASE_URI+"/apiext/v1/shipmentupload/";
                        nTranLink = SB_BASE_URI;
                    }
                    else
                    {
                        nHeaders["Sid"] = nSmartBOLIntegrationSetupDetails["smartbol_integration_sid"];
                        nHeaders["key"] = nSmartBOLIntegrationSetupDetails["smartbol_integration_key"];
                    }
                    nHeaders["Content-Type"] = "application/json";

                    var nBodyData = { "shipments": [] };

                    var nShipmentUploadBodyData = getShipmentUploadBodyData(nRecType, nRecID, nSmartBOLIntegrationSetupDetails[`smartbol_${recordName}_shipment_upload_fields`]);
                    log.debug({ title: strDebugTitle, details: "nShipmentUploadBodyData ("+nShipmentUploadBodyData.length+") : "+JSON.stringify(nShipmentUploadBodyData) });
                    if(nShipmentUploadBodyData.length > 0) {
                        nBodyData["shipments"] = nShipmentUploadBodyData;
                    }
                    if(nBodyData["shipments"].length > 0)
                    {
                        log.debug({title : strDebugTitle, details : "REQUEST_URI : "+REQUEST_URI+" || nHeaders : "+nHeaders+" JSON : "+JSON.stringify(nHeaders) });
                        var nResponse = https.request({ method: https.Method.POST, url: REQUEST_URI, body: JSON.stringify(nBodyData), headers: nHeaders }); 
                        var nResponseCode = nResponse.code;
                        log.debug({title : strDebugTitle, details : "nResponseCode : "+nResponseCode });
                        var nResponseBody = JSON.parse(nResponse.body);
                        if(nResponseCode == 200)
                        {
                            var nJSAuthorizeData = JSON.parse(nResponse.body);
                            log.debug({ title: strDebugTitle, details: 'nJSAuthorizeData : '+JSON.stringify(nJSAuthorizeData) });
                            if(Object.keys(nJSAuthorizeData).length > 0)
                            {
                                var nSmartBOLTransID = nJSAuthorizeData.transid;
                                var nIsThatRecordCreatedByBulkProcessing = isThatRecordCreatedByBulkProcessing(nRecID);
                                log.debug({ title: strDebugTitle, details: "nIsThatRecordCreatedByBulkProcessing : "+nIsThatRecordCreatedByBulkProcessing });
                                if((nIsThatRecordCreatedByBulkProcessing == true) || (nSmartBOLIntegrationSetupDetails[`hide_${recordName}_popupresponse_btn`] == true))
                                {
                                    var nSubmittedReocrdID = record.submitFields({
                                        type: nRecType,
                                        id: nRecID,
                                        values: {
                                            "custbody_smartbol_shipment_upload": true,
                                            "custbody_smartbol_message_upload": true,
                                            "custbody_smartbol_is_error_message": false,
                                            "custbody_smartbol_error_message": "",
                                            "custbody_smartbol_transaction_link": nTranLink+nSmartBOLTransID
                                        }
                                    });
                                    log.debug({ title: strDebugTitle, details: "nSubmittedReocrdID : "+nSubmittedReocrdID });
                                }
                                else
                                {
                                    var nSubmittedReocrdID = record.submitFields({
                                        type: nRecType,
                                        id: nRecID,
                                        values: {
                                            "custbody_smartbol_shipment_upload": true,
                                            "custbody_smartbol_is_error_message": false,
                                            "custbody_smartbol_error_message": "",
                                            "custbody_smartbol_transaction_link": nTranLink+nSmartBOLTransID
                                        }
                                    });
                                    log.debug({ title: strDebugTitle, details: "nSubmittedReocrdID : "+nSubmittedReocrdID });
                                }
                            }
                            // response.write(JSON.stringify({ status: "success", message: "Shipment uploaded successfully.", transactionLink: "https://app.smartbol.com" + nSmartBOLTransID }));
                        }
                        else
                        {
                            var nJSAuthorizeErrorData = JSON.parse(nResponse.body);
                            log.error({ title: strDebugTitle, details: 'Shipment Upload Error : '+JSON.stringify(nJSAuthorizeErrorData) });
                            if(isThereValue(nJSAuthorizeErrorData))
                            {
                                var nIsThatRecordCreatedByBulkProcessing = isThatRecordCreatedByBulkProcessing(nRecID);
                                log.debug({ title: strDebugTitle, details: "nIsThatRecordCreatedByBulkProcessing : "+nIsThatRecordCreatedByBulkProcessing });
                                if((nIsThatRecordCreatedByBulkProcessing == true) || (nSmartBOLIntegrationSetupDetails[`hide_${recordName}_popupresponse_btn`] == true))
                                {
                                    var nSubmittedReocrdID = record.submitFields({
                                        type: nRecType,
                                        id: nRecID,
                                        values: {
                                            "custbody_smartbol_is_error_message": false,
                                            "custbody_smartbol_error_message": JSON.stringify(nJSAuthorizeErrorData)
                                        }
                                    });
                                    log.debug({ title: strDebugTitle, details: "nSubmittedReocrdID : "+nSubmittedReocrdID });
                                }
                                else
                                {
                                    var nSubmittedReocrdID = record.submitFields({
                                        type: nRecType,
                                        id: nRecID,
                                        values: {
                                            "custbody_smartbol_is_error_message": true,
                                            "custbody_smartbol_error_message": JSON.stringify(nJSAuthorizeErrorData)
                                        }
                                    });
                                    log.debug({ title: strDebugTitle, details: "nSubmittedReocrdID : "+nSubmittedReocrdID });
                                }
                            }
                        }
                        // response.write(JSON.stringify({ status: "error", message: "SmartBOL API Error.", details: nResponseBody }));
                    }
                    else
                    { 
                        var nIsThatmRecordCreatedByBulkProcessing = isThatRecordCreatedByBulkProcessing(nRecID);
                        log.debug({ title: strDebugTitle, details: "nIsThatmRecordCreatedByBulkProcessing : "+nIsThatmRecordCreatedByBulkProcessing });
                        if((nIsThatmRecordCreatedByBulkProcessing == true) || (nSmartBOLIntegrationSetupDetails[`hide_${recordName}_popupresponse_btn`] == true))
                        {
                            var nSubmittedReocrdID = record.submitFields({
                                type: nRecType,
                                id: nRecID,
                                values: {
                                    "custbody_smartbol_is_error_message": false,
                                    "custbody_smartbol_error_message": JSON.stringify({"code":"INVALID_SHIPMENTS_DATA","message":"Invalid shipments payload data. Contact your administrator"})
                                }
                            });
                            log.error({ title: strDebugTitle, details: "Shipment Upload Error : "+JSON.stringify({"code":"INVALID_SHIPMENTS_DATA","message":"Invalid shipments payload data. Contact your administrator"}) });
                        }
                        else
                        {
                            var nSubmittedReocrdID = record.submitFields({
                                type: nRecType,
                                id: nRecID,
                                values: {
                                    "custbody_smartbol_is_error_message": true,
                                    "custbody_smartbol_error_message": JSON.stringify({"code":"INVALID_SHIPMENTS_DATA","message":"Invalid shipments payload data. Contact your administrator"})
                                }
                            });
                            log.error({ title: strDebugTitle, details: "Shipment Upload Error : "+JSON.stringify({"code":"INVALID_SHIPMENTS_DATA","message":"Invalid shipments payload data. Contact your administrator"}) });
                        }
                    }
                    // response.write(JSON.stringify({ status: "error", message: "Invalid request method." }));
                }
            }

        } catch (err) {
            log.error({ title: strDebugTitle + ' - map', details: err.message });
        }
    };

    /**
     *
     * @param {Object} context - The summarize context object.
     */    
    const summarize = (summary) => {
        try {
            
        } catch (err) {
            log.error({ title: strDebugTitle + ' - summarize', details: err.message });
        }
    };

    function getSmartBOLIntegrationSetupDetails()
    {
        var rtnData = { "resFlg": false, "recordid": "", "isactive_fulfill_shipmentupload": "", "isactive_fulfill_shipmentupload_btn": "", "isactive_salesord_shipmentupload": "", "isactive_salesord_shipmentupload_btn": "", "hide_fulfill_popupresponse": "", "hide_fulfill_popupresponse_btn": "", "hide_salesord_popupresponse": "", "hide_salesord_popupresponse_btn": "", "isactive_pdfdownload": "", "smartbol_account_type": "", "smartbol_integration_sid": "", "smartbol_integration_key": "", "smartbol_fulfill_shipment_upload_fields": {}, "smartbol_salesord_shipment_upload_fields": {} };
        try
        {
            var nSmartBOLIntegrationSetupSearchResults = search.create({
                type: "customrecord_smartbol_integration_setup",
                filters: ["isinactive","is","F"],
                columns:
                [
                    search.createColumn({name: "internalid", label: "Internal ID"}),
                    search.createColumn({name: "custrecord_smartbol_activeshipmentupload", label: "Is Active Shipment Upload"}),
                    search.createColumn({name: "custrecord_smartbol_if_activeshipup_btn", label: "Is Active Shipment Upload (Button Trigger)"}),
                    search.createColumn({name: "custrecord_smartbol_so_activeshipupload", label: "Is Active Shipment Upload SO"}),
                    search.createColumn({name: "custrecord_smartbol_so_activeshipup_btn", label: "Is Active Shipment Upload SO (Button Trigger)"}),
                    search.createColumn({name: "custrecord_smartbol_hide_popup_response", label: "Hide In Popup Response"}),
                    search.createColumn({name: "custrecord_smartbol_if_hide_response_btn", label: "Hide In Popup Response (Button Trigger)"}),
                    search.createColumn({name: "custrecord_smartbol_so_hide_pop_response", label: "Hide In Popup Response SO"}),
                    search.createColumn({name: "custrecord_smartbol_so_hide_response_btn", label: "Hide In Popup Response SO (Button Trigger)"}),
                    search.createColumn({name: "custrecord_smartbol_active_pdf_download", label: "Is Active PDF Download"}),
                    search.createColumn({name: "custrecord_smartbol_account_type", label: "SmartBOL Account Type"}),
                    search.createColumn({name: "custrecord_smartbol_integration_sid", label: "Integration SID"}),
                    search.createColumn({name: "custrecord_smartbol_integration_key", label: "Integration KEY"}),
                    search.createColumn({name: "custrecord_smartbol_shipment_up_fields", label: "SmartBOL Shipment Upload Fields"}),
                    search.createColumn({name: "custrecord_smartbol_so_shipment_up_flds", label: "SmartBOL Shipment Upload SO Fields"})
                ]
            }).run().getRange({start:0,end:1000});
            log.debug({ title: strDebugTitle, details: "nSmartBOLIntegrationSetupSearchResults : "+nSmartBOLIntegrationSetupSearchResults.length });
            if(nSmartBOLIntegrationSetupSearchResults.length > 0)
            {
                rtnData["resFlg"] = true;
                rtnData["recordid"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "internalid" });
                rtnData["isactive_fulfill_shipmentupload"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_activeshipmentupload" });
                rtnData["isactive_fulfill_shipmentupload_btn"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_if_activeshipup_btn" });
                rtnData["isactive_salesord_shipmentupload"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_so_activeshipupload" });
                rtnData["isactive_salesord_shipmentupload_btn"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_so_activeshipup_btn" });
                rtnData["hide_fulfill_popupresponse"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_hide_popup_response" });
                rtnData["hide_fulfill_popupresponse_btn"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_if_hide_response_btn" });
                rtnData["hide_salesord_popupresponse"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_so_hide_pop_response" });
                rtnData["hide_salesord_popupresponse_btn"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_so_hide_response_btn" });
                rtnData["isactive_pdfdownload"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_active_pdf_download" });
                rtnData["smartbol_account_type"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_account_type" });
                rtnData["smartbol_integration_sid"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_integration_sid" });
                rtnData["smartbol_integration_key"] = nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_integration_key" });
                if(isThereValue(nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_shipment_up_fields" }))) {
                    rtnData["smartbol_fulfill_shipment_upload_fields"] = JSON.parse(nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_shipment_up_fields" }));
                }
                if(isThereValue(nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_so_shipment_up_flds" }))) {
                    rtnData["smartbol_salesord_shipment_upload_fields"] = JSON.parse(nSmartBOLIntegrationSetupSearchResults[0].getValue({ name: "custrecord_smartbol_so_shipment_up_flds" }));
                }
            }
        }
        catch(err) {
            log.error({ title: strDebugTitle+" (getSmartBOLIntegrationSetupDetails) Error", details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
        }
        return rtnData;
    }

    function getShipmentUploadBodyData(nRecType, nRecID, nIntegrationSetupDetails)
    {
        var rtnData = [];
        try
        {
            var objRecord = record.load({
                type: nRecType,
                id: nRecID,
                isDynamic: true
            });
            var nStrJSData = {};
            var nCompanyFlg = false;
            var nSalesOrdFlg = false;
            var nCustomerFlg = false;
            var nSubsidiaryFlg = false;
            var nCompanyAddressFlg = false;
            var nCustomerAddressFlg = false;
            var nItemFulfillmentAddressFlg = false;
            var nConfigObj = new Object();
            var objSalesOrdRecord = new Object();
            var objCustomerRecord = new Object();
            var objSubsidiaryRecord = new Object();
            var objCompanyAddressRecord = new Object();
            var objCustomerAddressRecord = new Object();
            var objItemFulfillmentAddressRecord = new Object();
  
            if(nRecType == "itemfulfillment")
            {
                if(nIntegrationSetupDetails['shipment_header_fields'].length > 0)
                {
                    for(var i=0; i<nIntegrationSetupDetails["shipment_header_fields"].length; i++)
                    {
                        var nSmartBOLFieldID = nIntegrationSetupDetails["shipment_header_fields"][i].custpage_smartbol_shipment_detail_fields;
                        var nNetSuiteFieldID = nIntegrationSetupDetails["shipment_header_fields"][i].custpage_smartbol_netsuite_fields;
                        var nStaticFieldValue = nIntegrationSetupDetails["shipment_header_fields"][i].custpage_smartbol_static_value_fields;
                        if(isThereValue(nSmartBOLFieldID))
                        {
                            if((isThereValue(nNetSuiteFieldID) == false) && (isThereValue(nStaticFieldValue) == false)) {
                                //nStrJSData[nSmartBOLFieldID] = null;
                            }
                            else
                            {
                                if(isThereValue(nStaticFieldValue)) {
                                    nStrJSData[nSmartBOLFieldID] = nStaticFieldValue;
                                }
                                else if(isThereValue(nNetSuiteFieldID))
                                {
                                    var nNetSuiteRecordType = nNetSuiteFieldID.toString().split("___")[0];
                                    if(isThereValue(nNetSuiteRecordType))
                                    {
                                        if(nNetSuiteFieldID.toString().split("___").length == 3)
                                        {
                                            var nNetSuiteSublistID = nNetSuiteFieldID.toString().split("___")[1];
                                            var nNetSuiteSublistFieldID = nNetSuiteFieldID.toString().split("___")[2];
                                            if(nNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nNetSuiteSublistID == "item")
                                                {
                                                    var objNetSuiteSublistField = objRecord.getSublistField({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistField ("+nNetSuiteSublistID+" : "+nNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                    if(isThereValue(objNetSuiteSublistField))
                                                    {
                                                        if(objNetSuiteSublistField.type == "select")
                                                        {
                                                            if(nNetSuiteSublistFieldID == "location")
                                                            {
                                                                var nLocation = objRecord.getSublistText({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                var nLocationNoHierarchy = nLocation.toString().split(" : ");
                                                                nStrJSData[nSmartBOLFieldID] = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //var nSrcLocation = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //nStrJSData[nSmartBOLFieldID] = nSrcLocation.substring(0, 10);
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                        else if(objNetSuiteSublistField.type == "date")
                                                        {
                                                            if(nSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                        } else {
                                                            nStrJSData[nSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                        }
                                                    }
                                                    
                                                }
                                                else
                                                {
                                                    if(nItemFulfillmentAddressFlg == true)
                                                    {
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objItemFulfillmentAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objItemFulfillmentAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                        nItemFulfillmentAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if((nNetSuiteRecordType == "salesorder")  && (nNetSuiteSublistID == "item"))
                                            {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nNetSuiteSublistID+" : "+nNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nNetSuiteSublistID+" : "+nNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerAddressFlg == true)
                                                    {
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objCustomerAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerAddressRecord = getCustomerAddresses(nCustomerID);
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objCustomerAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                        nCustomerAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyAddressFlg == true)
                                                {
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nStrJSData[nSmartBOLFieldID] = objCompanyAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                    }
                                                }
                                                else
                                                {
                                                    objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nStrJSData[nSmartBOLFieldID] = objCompanyAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                    }
                                                    nCompanyAddressFlg = true;
                                                }
                                            }
                                            if(nNetSuiteRecordType == "subsidiary")
                                            {
                                                var nSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                if(isThereValue(nSubsidiaryID))
                                                {
                                                    if(nSubsidiaryFlg == true)
                                                    {
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objSubsidiaryRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSubsidiaryRecord = getSubsidiaryAddresses(nSubsidiaryID);
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objSubsidiaryRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                        nSubsidiaryFlg = true;
                                                    }
                                                }
                                            }
                                        }
                                        if(nNetSuiteFieldID.toString().split("___").length == 2)
                                        {
                                            var nNetSuiteBodyFieldID = nNetSuiteFieldID.toString().split("___")[1];
                                            if(nNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nNetSuiteBodyFieldID == "tranid")
                                                {
                                                    var nLookupItemFulfillmentFields = search.lookupFields({ type: nNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                    nStrJSData[nSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                }
                                                else
                                                {
                                                    var objNetSuiteBodyField = objRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                    if(isThereValue(objNetSuiteBodyField))
                                                    {
                                                        if(objNetSuiteBodyField.type == "select") {
                                                            nStrJSData[nSmartBOLFieldID] = objRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                        }
                                                        else if(objNetSuiteBodyField.type == "date")
                                                        {
                                                            if(nSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                        } else {
                                                            nStrJSData[nSmartBOLFieldID] = objRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                        }
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "salesorder")
                                            {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                log.debug({ title: strDebugTitle, details: "nCustomerID: "+ nCustomerID});
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerRecord = record.load({ type: nNetSuiteRecordType, id: nCustomerID, isDynamic: true });
                                                        log.debug({title: strDebugTitle, details: "objCustomerRecord: "+objCustomerRecord});
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            nCustomerFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyFlg == true) {
                                                    nStrJSData[nSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                }
                                                else
                                                {
                                                    nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                    nStrJSData[nSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                    nCompanyFlg = true;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                if(nIntegrationSetupDetails["shipper_address_block"].length > 0)
                {
                    var nShipperAddressJS = {};
                    for(var j=0; j<nIntegrationSetupDetails["shipper_address_block"].length; j++)
                    {
                        var nShipperSmartBOLFieldID = nIntegrationSetupDetails["shipper_address_block"][j].custpage_smartbol_shipper_address_fields;
                        var nShipperNetSuiteFieldID = nIntegrationSetupDetails["shipper_address_block"][j].custpage_smartbol_address_ns_fields;
                        var nShipperStaticFieldValue = nIntegrationSetupDetails["shipper_address_block"][j].custpage_smartbol_address_static_fields;
                        if(isThereValue(nShipperSmartBOLFieldID))
                        {
                            if((!isThereValue(nShipperNetSuiteFieldID)) && (!isThereValue(nShipperStaticFieldValue))) {
                                //nShipperAddressJS[nShipperSmartBOLFieldID] = null;
                            }
                            else
                            {
                                if(isThereValue(nShipperStaticFieldValue)) {
                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nShipperStaticFieldValue;
                                }
                                else if(isThereValue(nShipperNetSuiteFieldID))
                                {
                                    var nShipperNetSuiteRecordType = nShipperNetSuiteFieldID.toString().split("___")[0];
                                    if(isThereValue(nShipperNetSuiteRecordType))
                                    {
                                        if(nShipperNetSuiteFieldID.toString().split("___").length == 3)
                                        {
                                            var nShipperNetSuiteSublistID = nShipperNetSuiteFieldID.toString().split("___")[1];
                                            var nShipperNetSuiteSublistFieldID = nShipperNetSuiteFieldID.toString().split("___")[2];
                                            if(nShipperNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nShipperNetSuiteSublistID == "item")
                                                {
                                                    var objNetSuiteSublistField = objRecord.getSublistField({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistField ("+nShipperNetSuiteSublistID+" : "+nShipperNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                    if(isThereValue(objNetSuiteSublistField))
                                                    {
                                                        if(objNetSuiteSublistField.type == "select")
                                                        {
                                                            if(nShipperNetSuiteSublistFieldID == "location")
                                                            {
                                                                var nLocation = objRecord.getSublistText({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                var nLocationNoHierarchy = nLocation.toString().split(" : ");
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //var nSrcLocation = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //nShipperAddressJS[nShipperSmartBOLFieldID] = nSrcLocation.substring(0, 10);
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                        else if(objNetSuiteSublistField.type == "date")
                                                        {
                                                            if(nShipperSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                        } else {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                        }
                                                    }
                                                }
                                                else
                                                {
                                                    if(nItemFulfillmentAddressFlg == true)
                                                    {
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objItemFulfillmentAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objItemFulfillmentAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                        nItemFulfillmentAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if((nShipperNetSuiteRecordType == "salesorder")  && (nShipperNetSuiteSublistID == "item"))
                                            {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nShipperNetSuiteSublistID+" : "+nShipperNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nShipperNetSuiteSublistID+" : "+nShipperNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerAddressFlg == true)
                                                    {
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerAddressRecord = getCustomerAddresses(nCustomerID);
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                        nCustomerAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyAddressFlg == true)
                                                {
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nShipperAddressJS[nShipperSmartBOLFieldID] = objCompanyAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                    }
                                                }
                                                else
                                                {
                                                    objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nShipperAddressJS[nShipperSmartBOLFieldID] = objCompanyAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                    }
                                                    nCompanyAddressFlg = true;
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "subsidiary")
                                            {
                                                var nSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                if(isThereValue(nSubsidiaryID))
                                                {
                                                    if(nSubsidiaryFlg == true)
                                                    {
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objSubsidiaryRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSubsidiaryRecord = getSubsidiaryAddresses(nSubsidiaryID);
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objSubsidiaryRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                        nSubsidiaryFlg = true;
                                                    }
                                                }
                                            }
                                            if (nShipperNetSuiteRecordType == "salesorder") {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                            
                                                if (isThereValue(nCreatedFromID)) {
                                                    if (nShipperNetSuiteSublistID == "shipping_address") {
                                                        if (nSalesOrdFlg = true) { 
                                                            objSalesOrdRecord = getSalesOrderAddresses(nCreatedFromID); 
                                                        }
                                                        if (Object.keys(objSalesOrdRecord).length > 0 && objSalesOrdRecord["shipping_address"]) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord["shipping_address"][nShipperNetSuiteSublistFieldID];
                                                        } else {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = null;
                                                        }
                                                    }
                                                } else {
                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = null;
                                                }
                                            }
                                        }
                                        if(nShipperNetSuiteFieldID.toString().split("___").length == 2)
                                        {
                                            var nShipperNetSuiteBodyFieldID = nShipperNetSuiteFieldID.toString().split("___")[1];
                                            if(nShipperNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nShipperNetSuiteBodyFieldID == "tranid")
                                                {
                                                    var nLookupItemFulfillmentFields = search.lookupFields({ type: nShipperNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                }
                                                else
                                                {
                                                    var objNetSuiteBodyField = objRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                    if(isThereValue(objNetSuiteBodyField))
                                                    {
                                                        if(objNetSuiteBodyField.type == "select") {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        }
                                                        else if(objNetSuiteBodyField.type == "date")
                                                        {
                                                            if(nShipperSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                        } else {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        }
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "salesorder")
                                            {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerRecord = record.load({ type: nNetSuiteRecordType, id: nCustomerID, isDynamic: true });
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            nCustomerFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyFlg == true) {
                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                }
                                                else
                                                {
                                                    nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                    nCompanyFlg = true;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    nStrJSData["shipper"] = nShipperAddressJS;
                }
                if(nIntegrationSetupDetails["consignee_address_block"].length > 0)
                {
                    var nConsigneeAddressJS = {};
                    for(var x=0; x<nIntegrationSetupDetails["consignee_address_block"].length; x++)
                    {
                        var nConsigneeSmartBOLFieldID = nIntegrationSetupDetails["consignee_address_block"][x].custpage_smartbol_consign_address_fields;
                        var nConsigneeNetSuiteFieldID = nIntegrationSetupDetails["consignee_address_block"][x].custpage_smartbol_consig_netsuite_fields;
                        var nConsigneeStaticFieldValue = nIntegrationSetupDetails["consignee_address_block"][x].custpage_smartbol_consigne_static_fields;
                        if(isThereValue(nConsigneeSmartBOLFieldID))
                        {
                            if((!isThereValue(nConsigneeNetSuiteFieldID)) && (!isThereValue(nConsigneeStaticFieldValue))) {
                                //nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = null;
                            }
                            else
                            {
                                if(isThereValue(nConsigneeStaticFieldValue)) {
                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nConsigneeStaticFieldValue;
                                }
                                else if(isThereValue(nConsigneeNetSuiteFieldID))
                                {
                                    var nConsigneeNetSuiteRecordType = nConsigneeNetSuiteFieldID.toString().split("___")[0];
                                    if(isThereValue(nConsigneeNetSuiteRecordType))
                                    {
                                        if(nConsigneeNetSuiteFieldID.toString().split("___").length == 3)
                                        {
                                            var nConsigneeNetSuiteSublistID = nConsigneeNetSuiteFieldID.toString().split("___")[1];
                                            var nConsigneeNetSuiteSublistFieldID = nConsigneeNetSuiteFieldID.toString().split("___")[2];
                                            if(nConsigneeNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nConsigneeNetSuiteSublistID == "item")
                                                {
                                                    var objNetSuiteSublistField = objRecord.getSublistField({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistField ("+nConsigneeNetSuiteSublistID+" : "+nConsigneeNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                    if(isThereValue(objNetSuiteSublistField))
                                                    {
                                                        if(objNetSuiteSublistField.type == "select")
                                                        {
                                                            if(nConsigneeNetSuiteSublistFieldID == "location")
                                                            {
                                                                var nLocation = objRecord.getSublistText({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                var nLocationNoHierarchy = nLocation.toString().split(" : ");
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //var nSrcLocation = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSrcLocation.substring(0, 10);
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                        else if(objNetSuiteSublistField.type == "date")
                                                        {
                                                            if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                        } else {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                        }
                                                    }
                                                }
                                                else
                                                {
                                                    if(nItemFulfillmentAddressFlg == true)
                                                    {
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objItemFulfillmentAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objItemFulfillmentAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                        nItemFulfillmentAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if((nConsigneeNetSuiteRecordType == "salesorder")  && (nConsigneeNetSuiteSublistID == "item"))
                                            {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nConsigneeNetSuiteSublistID+" : "+nConsigneeNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nConsigneeNetSuiteSublistID+" : "+nConsigneeNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "customer")
                                            {
                                                var nConsigneeCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nConsigneeCustomerID))
                                                {
                                                    if(nCustomerAddressFlg == true)
                                                    {
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerAddressRecord = getCustomerAddresses(nConsigneeCustomerID);
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                        nCustomerAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyAddressFlg == true)
                                                {
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCompanyAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                    }
                                                }
                                                else
                                                {
                                                    objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCompanyAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                    }
                                                    nCompanyAddressFlg = true;
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "subsidiary")
                                            {
                                                var nConsigneeSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                if(isThereValue(nConsigneeSubsidiaryID))
                                                {
                                                    if(nSubsidiaryFlg == true)
                                                    {
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSubsidiaryRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSubsidiaryRecord = getSubsidiaryAddresses(nConsigneeSubsidiaryID);
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSubsidiaryRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                        nSubsidiaryFlg = true;
                                                    }
                                                }
                                            }
                                            if (nConsigneeNetSuiteRecordType == "salesorder") {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                            
                                                if (isThereValue(nCreatedFromID)) {
                                                    if (nConsigneeNetSuiteSublistID == "shipping_address") {
                                                        if (nSalesOrdFlg = true) { 
                                                            objSalesOrdRecord = getSalesOrderAddresses(nCreatedFromID);
                                                        }
                                                        if (Object.keys(objSalesOrdRecord).length > 0 && objSalesOrdRecord["shipping_address"]) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord["shipping_address"][nConsigneeNetSuiteSublistFieldID];
                                                        } else {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = null;
                                                        }
                                                    }
                                                } else {
                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = null;
                                                }
                                            }
                                        }
                                        if(nConsigneeNetSuiteFieldID.toString().split("___").length == 2)
                                        {
                                            var nConsigneeNetSuiteBodyFieldID = nConsigneeNetSuiteFieldID.toString().split("___")[1];
                                            if(nConsigneeNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nConsigneeNetSuiteBodyFieldID == "tranid")
                                                {
                                                    var nLookupItemFulfillmentFields = search.lookupFields({ type: nConsigneeNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                }
                                                else
                                                {
                                                    var objNetSuiteBodyField = objRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                    if(isThereValue(objNetSuiteBodyField))
                                                    {
                                                        if(objNetSuiteBodyField.type == "select") {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        }
                                                        else if(objNetSuiteBodyField.type == "date")
                                                        {
                                                            if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                        } else {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        }
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "salesorder")
                                            {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerRecord = record.load({ type: nNetSuiteRecordType, id: nCustomerID, isDynamic: true });
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            nCustomerFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyFlg == true) {
                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                }
                                                else
                                                {
                                                    nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                    nCompanyFlg = true;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    nStrJSData["consignee"] = nConsigneeAddressJS;
                }
                if(nIntegrationSetupDetails["bill_to_address_block"].length > 0)
                {
                    var nBillToAddressJS = {};
                    for(var y=0; y<nIntegrationSetupDetails["bill_to_address_block"].length; y++)
                    {
                        var nBillToSmartBOLFieldID = nIntegrationSetupDetails["bill_to_address_block"][y].custpage_smartbol_bill_to_address_fields;
                        var nBillToNetSuiteFieldID = nIntegrationSetupDetails["bill_to_address_block"][y].custpage_smartbol_billto_netsuite_fields;
                        var nBillToStaticFieldValue = nIntegrationSetupDetails["bill_to_address_block"][y].custpage_smartbol_billto_static_fields;
                        if(isThereValue(nBillToSmartBOLFieldID))
                        {
                            if((!isThereValue(nBillToNetSuiteFieldID)) && (!isThereValue(nBillToStaticFieldValue))) {
                                //nBillToAddressJS[nBillToSmartBOLFieldID] = null;
                            }
                            else
                            {
                                if(isThereValue(nBillToStaticFieldValue)) {
                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nBillToStaticFieldValue;
                                }
                                else if(isThereValue(nBillToNetSuiteFieldID))
                                {
                                    var nBillToNetSuiteRecordType = nBillToNetSuiteFieldID.toString().split("___")[0];
                                    if(isThereValue(nBillToNetSuiteRecordType))
                                    {
                                        if(nBillToNetSuiteFieldID.toString().split("___").length == 3)
                                        {
                                            var nBillToNetSuiteSublistID = nBillToNetSuiteFieldID.toString().split("___")[1];
                                            var nBillToNetSuiteSublistFieldID = nBillToNetSuiteFieldID.toString().split("___")[2];
                                            if(nBillToNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nBillToNetSuiteSublistID == "item")
                                                {
                                                    var objNetSuiteSublistField = objRecord.getSublistField({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistField ("+nBillToNetSuiteSublistID+" : "+nBillToNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                    if(isThereValue(objNetSuiteSublistField))
                                                    {
                                                        if(objNetSuiteSublistField.type == "select")
                                                        {
                                                            if(nBillToNetSuiteSublistFieldID == "location")
                                                            {
                                                                var nLocation = objRecord.getSublistText({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                var nLocationNoHierarchy = nLocation.toString().split(" : ");
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //var nSrcLocation = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //nBillToAddressJS[nBillToSmartBOLFieldID] = nSrcLocation.substring(0, 10);
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                        else if(objNetSuiteSublistField.type == "date")
                                                        {
                                                            if(nBillToSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                        } else {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                        }
                                                    }
                                                }
                                                else
                                                {
                                                    if(nItemFulfillmentAddressFlg == true)
                                                    {
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objItemFulfillmentAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objItemFulfillmentAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                        nItemFulfillmentAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if((nBillToNetSuiteRecordType == "salesorder")  && (nBillToNetSuiteSublistID == "item"))
                                            {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nBillToNetSuiteSublistID+" : "+nBillToNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nBillToSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nBillToNetSuiteSublistID+" : "+nBillToNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nBillToSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "customer")
                                            {
                                                var nBillToCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nBillToCustomerID))
                                                {
                                                    if(nCustomerAddressFlg == true)
                                                    {
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerAddressRecord = getCustomerAddresses(nBillToCustomerID);
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                        nCustomerAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyAddressFlg == true)
                                                {
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nBillToAddressJS[nBillToSmartBOLFieldID] = objCompanyAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                    }
                                                }
                                                else
                                                {
                                                    objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nBillToAddressJS[nBillToSmartBOLFieldID] = objCompanyAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                    }
                                                    nCompanyAddressFlg = true;
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "subsidiary")
                                            {
                                                var nBillToSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                if(isThereValue(nBillToSubsidiaryID))
                                                {
                                                    if(nSubsidiaryFlg == true)
                                                    {
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objSubsidiaryRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSubsidiaryRecord = getSubsidiaryAddresses(nBillToSubsidiaryID);
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objSubsidiaryRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                        nSubsidiaryFlg = true;
                                                    }
                                                }
                                            }
                                            if (nBillToNetSuiteRecordType == "salesorder") {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                            
                                                if (isThereValue(nCreatedFromID)) {
                                                    if (nBillToNetSuiteSublistID == "shipping_address") {
                                                        if (nSalesOrdFlg = true) { 
                                                            objSalesOrdRecord = getSalesOrderAddresses(nCreatedFromID); 
                                                        }
                                                        if (Object.keys(objSalesOrdRecord).length > 0 && objSalesOrdRecord["shipping_address"]) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord["shipping_address"][nBillToNetSuiteSublistFieldID];
                                                        } else {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = null;
                                                        }
                                                    }
                                                } else {
                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = null;
                                                }
                                            }
                                        } 
                                        if(nBillToNetSuiteFieldID.toString().split("___").length == 2)
                                        {
                                            var nBillToNetSuiteBodyFieldID = nBillToNetSuiteFieldID.toString().split("___")[1];
                                            if(nBillToNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nBillToNetSuiteBodyFieldID == "tranid")
                                                {
                                                    var nLookupItemFulfillmentFields = search.lookupFields({ type: nBillToNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                }
                                                else
                                                {
                                                    var objNetSuiteBodyField = objRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                    if(isThereValue(objNetSuiteBodyField))
                                                    {
                                                        if(objNetSuiteBodyField.type == "select") {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        }
                                                        else if(objNetSuiteBodyField.type == "date")
                                                        {
                                                            if(nBillToSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                        } else {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        }
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "salesorder")
                                            {
                                                var nCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nBillToAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nBillToAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nBillToSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerRecord = record.load({ type: nNetSuiteRecordType, id: nCustomerID, isDynamic: true });
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nBillToSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            nCustomerFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyFlg == true) {
                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                }
                                                else
                                                {
                                                    nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                    nCompanyFlg = true;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    nStrJSData["billto"] = nBillToAddressJS;
                }
                if(nIntegrationSetupDetails["shipment_line_item_fields"].length > 0)
                {
                    var nLineItems = [];
                    var nItemFulfillmentLineCount = objRecord.getLineCount({ sublistId: "item" });
                    if(nItemFulfillmentLineCount > 0)
                    {
                        for(var lineIdx=0; lineIdx<nItemFulfillmentLineCount; lineIdx++)
                        {
                            var nStrJSLine = {};
                            for(var z=0; z<nIntegrationSetupDetails["shipment_line_item_fields"].length; z++)
                            {
                                var nLineSmartBOLFieldID = nIntegrationSetupDetails["shipment_line_item_fields"][z].custpage_smartbol_line_item_fields;
                                var nLineNetSuiteFieldID = nIntegrationSetupDetails["shipment_line_item_fields"][z].custpage_smartbol_line_netsuite_fields;
                                var nLineStaticFieldValue = nIntegrationSetupDetails["shipment_line_item_fields"][z].custpage_smartbol_line_static_fields;
                                if(isThereValue(nLineSmartBOLFieldID))
                                {
                                    if((isThereValue(nLineNetSuiteFieldID) == false) && (isThereValue(nLineStaticFieldValue) == false)) {
                                        //nStrJSLine[nLineSmartBOLFieldID] = null;
                                    }
                                    else
                                    {
                                        if(isThereValue(nLineStaticFieldValue)) {
                                            nStrJSLine[nLineSmartBOLFieldID] = nLineStaticFieldValue;
                                        }
                                        else if(isThereValue(nLineNetSuiteFieldID))
                                        {
                                            var nLineNetSuiteRecordType = nLineNetSuiteFieldID.toString().split("___")[0];
                                            if(isThereValue(nLineNetSuiteRecordType))
                                            {
                                                if(nLineNetSuiteFieldID.toString().split("___").length == 3)
                                                {
                                                    var nLineNetSuiteSublistID = nLineNetSuiteFieldID.toString().split("___")[1];
                                                    var nLineNetSuiteSublistFieldID = nLineNetSuiteFieldID.toString().split("___")[2];
                                                    if(nLineNetSuiteRecordType == "itemfulfillment")
                                                    {
                                                        if(nLineNetSuiteSublistID == "item")
                                                        {
                                                            var objNetSuiteSublistLineField = objRecord.getSublistField({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: lineIdx });
                                                            log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistLineField ("+nLineNetSuiteSublistID+" : "+nLineNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistLineField) });
                                                            if(isThereValue(objNetSuiteSublistLineField))
                                                            {
                                                                if(objNetSuiteSublistLineField.type == "select") {
                                                                    nStrJSLine[nLineSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: lineIdx });
                                                                }
                                                                else if(objNetSuiteSublistLineField.type == "date")
                                                                {
                                                                    var nLineSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: lineIdx });
                                                                    if(isThereValue(nLineSmartBOLDateFieldValue)) {
                                                                        nLineSmartBOLDateFieldValue = nLineSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nLineSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSLine[nLineSmartBOLFieldID] = nLineSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    if(nLineSmartBOLFieldID == "units")
                                                                    {
                                                                        var nNumericValue = 0;
                                                                        var nLineSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: lineIdx });
                                                                        var nNumValue = Number(nLineSmartBOLDateFieldValue);
                                                                        if(!Number.isNaN(nNumValue)) {
                                                                            nNumericValue = nNumValue.toFixed();
                                                                        }
                                                                        nStrJSLine[nLineSmartBOLFieldID] = nNumericValue;
                                                                    } else {
                                                                        nStrJSLine[nLineSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: lineIdx });
                                                                    }
                                                                }
                                                            }
                                                        }
                                                        else
                                                        {
                                                            if(nItemFulfillmentAddressFlg == true)
                                                            {
                                                                if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                                    nStrJSLine[nLineSmartBOLFieldID] = objItemFulfillmentAddressRecord[nLineNetSuiteSublistID][nLineNetSuiteSublistFieldID];
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                                if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                                    nStrJSLine[nLineSmartBOLFieldID] = objItemFulfillmentAddressRecord[nLineNetSuiteSublistID][nLineNetSuiteSublistFieldID];
                                                                }
                                                                nItemFulfillmentAddressFlg = true;
                                                            }
                                                        }
                                                    }
                                                    if((nLineNetSuiteRecordType == "salesorder")  && (nLineNetSuiteSublistID == "item"))
                                                    {
                                                        var nLineCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                        if(isThereValue(nLineCreatedFromID))
                                                        {
                                                            if(nSalesOrdFlg == true)
                                                            {
                                                                var nSalesOrderLine = objRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: "orderline", line: lineIdx });
                                                                var nSalesOrderLineNumber = objSalesOrdRecord.findSublistLineWithValue({ sublistId: nLineNetSuiteSublistID, fieldId: "line", value: nSalesOrderLine });
                                                                var objLineNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                log.debug({ title: strDebugTitle, details: "[salesorder] objLineNetSuiteSublistField ("+nLineNetSuiteSublistID+" : "+nLineNetSuiteSublistFieldID+") : "+JSON.stringify(objLineNetSuiteSublistField) });
                                                                if(isThereValue(objLineNetSuiteSublistField))
                                                                {
                                                                    if(objLineNetSuiteSublistField.type == "select") {
                                                                        nStrJSLine[nLineSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                    }
                                                                    else if(objLineNetSuiteSublistField.type == "date")
                                                                    {
                                                                        var nLineSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                        if(isThereValue(nLineSmartBOLDateFieldValue)) {
                                                                            nLineSmartBOLDateFieldValue = nLineSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                        } else {
                                                                            nLineSmartBOLDateFieldValue = null;
                                                                        }
                                                                        nStrJSLine[nLineSmartBOLFieldID] = nLineSmartBOLDateFieldValue;
                                                                    }
                                                                    else
                                                                    {
                                                                        if(nLineSmartBOLFieldID == "units")
                                                                        {
                                                                            var nNumericValue = 0;
                                                                            var nLineSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                            var nNumValue = Number(nLineSmartBOLDateFieldValue);
                                                                            if(!Number.isNaN(nNumValue)) {
                                                                                nNumericValue = nNumValue.toFixed();
                                                                            }
                                                                            nStrJSLine[nLineSmartBOLFieldID] = nNumericValue;
                                                                        } else {
                                                                            nStrJSLine[nLineSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objSalesOrdRecord = record.load({ type: nLineNetSuiteRecordType, id: nLineCreatedFromID, isDynamic: true });
                                                                var nSalesOrderLine = objRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: "orderline", line: lineIdx });
                                                                var nSalesOrderLineNumber = objSalesOrdRecord.findSublistLineWithValue({ sublistId: nLineNetSuiteSublistID, fieldId: "line", value: nSalesOrderLine });
                                                                var objLineNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                log.debug({ title: strDebugTitle, details: "[salesorder] objLineNetSuiteSublistField ("+nLineNetSuiteSublistID+" : "+nLineNetSuiteSublistFieldID+") : "+JSON.stringify(objLineNetSuiteSublistField) });
                                                                if(isThereValue(objLineNetSuiteSublistField))
                                                                {
                                                                    if(objLineNetSuiteSublistField.type == "select") {
                                                                        nStrJSLine[nLineSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                    }
                                                                    else if(objLineNetSuiteSublistField.type == "date")
                                                                    {
                                                                        var nLineSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                        if(isThereValue(nLineSmartBOLDateFieldValue)) {
                                                                            nLineSmartBOLDateFieldValue = nLineSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                        } else {
                                                                            nLineSmartBOLDateFieldValue = null;
                                                                        }
                                                                        nStrJSLine[nLineSmartBOLFieldID] = nLineSmartBOLDateFieldValue;
                                                                    }
                                                                    else
                                                                    {
                                                                        if(nLineSmartBOLFieldID == "units")
                                                                        {
                                                                            var nNumericValue = 0;
                                                                            var nLineSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                            var nNumValue = Number(nLineSmartBOLDateFieldValue);
                                                                            if(!Number.isNaN(nNumValue)) {
                                                                                nNumericValue = nNumValue.toFixed();
                                                                            }
                                                                            nStrJSLine[nLineSmartBOLFieldID] = nNumericValue;
                                                                        } else {
                                                                            nStrJSLine[nLineSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nLineNetSuiteSublistID, fieldId: nLineNetSuiteSublistFieldID, line: Number(nSalesOrderLineNumber) });
                                                                        }
                                                                    }
                                                                    nSalesOrdFlg = true;
                                                                }
                                                            }
                                                        }
                                                    }
                                                    if(nLineNetSuiteRecordType == "customer")
                                                    {
                                                        var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                        if(isThereValue(nCustomerID))
                                                        {
                                                            if(nCustomerAddressFlg == true)
                                                            {
                                                                if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                                    nStrJSLine[nLineSmartBOLFieldID] = objCustomerAddressRecord[nLineNetSuiteSublistID][nLineNetSuiteSublistFieldID];
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objCustomerAddressRecord = getCustomerAddresses(nCustomerID);
                                                                if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                                    nStrJSLine[nLineSmartBOLFieldID] = objCustomerAddressRecord[nLineNetSuiteSublistID][nLineNetSuiteSublistFieldID];
                                                                }
                                                                nCustomerAddressFlg = true;
                                                            }
                                                        }
                                                    }
                                                    if(nLineNetSuiteRecordType == "company")
                                                    {
                                                        if(nCompanyAddressFlg == true)
                                                        {
                                                            if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                                nStrJSLine[nLineSmartBOLFieldID] = objCompanyAddressRecord[nLineNetSuiteSublistID][nLineNetSuiteSublistFieldID];
                                                            }
                                                        }
                                                        else
                                                        {
                                                            objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                            if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                                nStrJSLine[nLineSmartBOLFieldID] = objCompanyAddressRecord[nLineNetSuiteSublistID][nLineNetSuiteSublistFieldID];
                                                            }
                                                            nCompanyAddressFlg = true;
                                                        }
                                                    }
                                                    if(nLineNetSuiteRecordType == "subsidiary")
                                                    {
                                                        var nSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                        if(isThereValue(nSubsidiaryID))
                                                        {
                                                            if(nSubsidiaryFlg == true)
                                                            {
                                                                if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                                    nStrJSLine[nLineSmartBOLFieldID] = objSubsidiaryRecord[nLineNetSuiteSublistID][nLineNetSuiteSublistFieldID];
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objSubsidiaryRecord = getSubsidiaryAddresses(nSubsidiaryID);
                                                                if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                                    nStrJSLine[nLineSmartBOLFieldID] = objSubsidiaryRecord[nLineNetSuiteSublistID][nLineNetSuiteSublistFieldID];
                                                                }
                                                                nSubsidiaryFlg = true;
                                                            }
                                                        }
                                                    }
                                                }
                                                if(nLineNetSuiteFieldID.toString().split("___").length == 2)
                                                {
                                                    var nLineNetSuiteBodyFieldID = nLineNetSuiteFieldID.toString().split("___")[1];
                                                    if(nLineNetSuiteRecordType == "itemfulfillment")
                                                    {
                                                        if(nLineNetSuiteBodyFieldID == "tranid")
                                                        {
                                                            var nLookupItemFulfillmentFields = search.lookupFields({ type: nLineNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                            nStrJSLine[nLineSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                        }
                                                        else
                                                        {
                                                            var objLineNetSuiteBodyField = objRecord.getField({ fieldId: nLineNetSuiteBodyFieldID });
                                                            log.debug({ title: strDebugTitle, details: "[itemfulfillment] objLineNetSuiteBodyField ("+nLineNetSuiteBodyFieldID+") : "+JSON.stringify(objLineNetSuiteBodyField) });
                                                            if(isThereValue(objLineNetSuiteBodyField))
                                                            {
                                                                if(objLineNetSuiteBodyField.type == "select") {
                                                                    nStrJSLine[nLineSmartBOLFieldID] = objRecord.getText({ fieldId: nLineNetSuiteBodyFieldID });
                                                                }
                                                                else if(objLineNetSuiteBodyField.type == "date")
                                                                {
                                                                    var nLineSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                    if(isThereValue(nLineSmartBOLBodyDateFieldValue)) {
                                                                        nLineSmartBOLBodyDateFieldValue = nLineSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nLineSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSLine[nLineSmartBOLFieldID] = nLineSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    if(nLineSmartBOLFieldID == "units")
                                                                    {
                                                                        var nNumericValue = 0;
                                                                        var nLineSmartBOLDateFieldValue = objRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                        var nNumValue = Number(nLineSmartBOLDateFieldValue);
                                                                        if(!Number.isNaN(nNumValue)) {
                                                                            nNumericValue = nNumValue.toFixed();
                                                                        }
                                                                        nStrJSLine[nLineSmartBOLFieldID] = nNumericValue;
                                                                    } else {
                                                                        nStrJSLine[nLineSmartBOLFieldID] = objRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    }
                                                    if(nLineNetSuiteRecordType == "salesorder")
                                                    {
                                                        var nLineCreatedFromID = objRecord.getValue({ fieldId: "createdfrom" });
                                                        if(isThereValue(nLineCreatedFromID))
                                                        {
                                                            if(nSalesOrdFlg == true)
                                                            {
                                                                var objLineNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nLineNetSuiteBodyFieldID });
                                                                log.debug({ title: strDebugTitle, details: "[salesorder] objLineNetSuiteBodyField ("+nLineNetSuiteBodyFieldID+") : "+JSON.stringify(objLineNetSuiteBodyField) });
                                                                if(isThereValue(objLineNetSuiteBodyField))
                                                                {
                                                                    if(objLineNetSuiteBodyField.type == "select") {
                                                                        nStrJSLine[nLineSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nLineNetSuiteBodyFieldID });
                                                                    }
                                                                    else if(objLineNetSuiteBodyField.type == "date")
                                                                    {
                                                                        var nLineSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                        if(isThereValue(nLineSmartBOLBodyDateFieldValue)) {
                                                                            nLineSmartBOLBodyDateFieldValue = nLineSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                        } else {
                                                                            nLineSmartBOLBodyDateFieldValue = null;
                                                                        }
                                                                        nStrJSLine[nLineSmartBOLFieldID] = nLineSmartBOLBodyDateFieldValue;
                                                                    }
                                                                    else
                                                                    {
                                                                        if(nLineSmartBOLFieldID == "units")
                                                                        {
                                                                            var nNumericValue = 0;
                                                                            var nLineSmartBOLDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                            var nNumValue = Number(nLineSmartBOLDateFieldValue);
                                                                            if(!Number.isNaN(nNumValue)) {
                                                                                nNumericValue = nNumValue.toFixed();
                                                                            }
                                                                            nStrJSLine[nLineSmartBOLFieldID] = nNumericValue;
                                                                        } else {
                                                                            nStrJSLine[nLineSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objSalesOrdRecord = record.load({ type: nLineNetSuiteRecordType, id: nLineCreatedFromID, isDynamic: true });
                                                                var objLineNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nLineNetSuiteBodyFieldID });
                                                                log.debug({ title: strDebugTitle, details: "[salesorder] objLineNetSuiteBodyField ("+nLineNetSuiteBodyFieldID+") : "+JSON.stringify(objLineNetSuiteBodyField) });
                                                                if(isThereValue(objLineNetSuiteBodyField))
                                                                {
                                                                    if(objLineNetSuiteBodyField.type == "select") {
                                                                        nStrJSLine[nLineSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nLineNetSuiteBodyFieldID });
                                                                    }
                                                                    else if(objLineNetSuiteBodyField.type == "date")
                                                                    {
                                                                        var nLineSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                        if(isThereValue(nLineSmartBOLBodyDateFieldValue)) {
                                                                            nLineSmartBOLBodyDateFieldValue = nLineSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                        } else {
                                                                            nLineSmartBOLBodyDateFieldValue = null;
                                                                        }
                                                                        nStrJSLine[nLineSmartBOLFieldID] = nLineSmartBOLBodyDateFieldValue;
                                                                    }
                                                                    else
                                                                    {
                                                                        if(nLineSmartBOLFieldID == "units")
                                                                        {
                                                                            var nNumericValue = 0;
                                                                            var nLineSmartBOLDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                            var nNumValue = Number(nLineSmartBOLDateFieldValue);
                                                                            if(!Number.isNaN(nNumValue)) {
                                                                                nNumericValue = nNumValue.toFixed();
                                                                            }
                                                                            nStrJSLine[nLineSmartBOLFieldID] = nNumericValue;
                                                                        } else {
                                                                            nStrJSLine[nLineSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                        }
                                                                    }
                                                                    nSalesOrdFlg = true;
                                                                }
                                                            }
                                                        }
                                                    }
                                                    if(nLineNetSuiteRecordType == "customer")
                                                    {
                                                        var nLineCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                        if(isThereValue(nLineCustomerID))
                                                        {
                                                            if(nCustomerFlg == true)
                                                            {
                                                                var objLineNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nLineNetSuiteBodyFieldID });
                                                                log.debug({ title: strDebugTitle, details: "[customer] objLineNetSuiteBodyField ("+nLineNetSuiteBodyFieldID+") : "+JSON.stringify(objLineNetSuiteBodyField) });
                                                                if(isThereValue(objLineNetSuiteBodyField))
                                                                {
                                                                    if(objLineNetSuiteBodyField.type == "select") {
                                                                        nStrJSLine[nLineSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nLineNetSuiteBodyFieldID });
                                                                    }
                                                                    else if(objLineNetSuiteBodyField.type == "date")
                                                                    {
                                                                        var nLineSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                        if(isThereValue(nLineSmartBOLBodyDateFieldValue)) {
                                                                            nLineSmartBOLBodyDateFieldValue = nLineSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                        } else {
                                                                            nLineSmartBOLBodyDateFieldValue = null;
                                                                        }
                                                                        nStrJSLine[nLineSmartBOLFieldID] = nLineSmartBOLBodyDateFieldValue;
                                                                    }
                                                                    else
                                                                    {
                                                                        if(nLineSmartBOLFieldID == "units")
                                                                        {
                                                                            var nNumericValue = 0;
                                                                            var nLineSmartBOLDateFieldValue = objCustomerRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                            var nNumValue = Number(nLineSmartBOLDateFieldValue);
                                                                            if(!Number.isNaN(nNumValue)) {
                                                                                nNumericValue = nNumValue.toFixed();
                                                                            }
                                                                            nStrJSLine[nLineSmartBOLFieldID] = nNumericValue;
                                                                        } else {
                                                                            nStrJSLine[nLineSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objCustomerRecord = record.load({ type: nLineNetSuiteRecordType, id: nLineCustomerID, isDynamic: true });
                                                                var objLineNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nLineNetSuiteBodyFieldID });
                                                                log.debug({ title: strDebugTitle, details: "[customer] objLineNetSuiteBodyField ("+nLineNetSuiteBodyFieldID+") : "+JSON.stringify(objLineNetSuiteBodyField) });
                                                                if(isThereValue(objLineNetSuiteBodyField))
                                                                {
                                                                    if(objLineNetSuiteBodyField.type == "select") {
                                                                        nStrJSLine[nLineSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nLineNetSuiteBodyFieldID });
                                                                    }
                                                                    else if(objLineNetSuiteBodyField.type == "date")
                                                                    {
                                                                        var nLineSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                        if(isThereValue(nLineSmartBOLBodyDateFieldValue)) {
                                                                            nLineSmartBOLBodyDateFieldValue = nLineSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                        } else {
                                                                            nLineSmartBOLBodyDateFieldValue = null;
                                                                        }
                                                                        nStrJSLine[nLineSmartBOLFieldID] = nLineSmartBOLBodyDateFieldValue;
                                                                    }
                                                                    else
                                                                    {
                                                                        if(nLineSmartBOLFieldID == "units")
                                                                        {
                                                                            var nNumericValue = 0;
                                                                            var nLineSmartBOLDateFieldValue = objCustomerRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                            var nNumValue = Number(nLineSmartBOLDateFieldValue);
                                                                            if(!Number.isNaN(nNumValue)) {
                                                                                nNumericValue = nNumValue.toFixed();
                                                                            }
                                                                            nStrJSLine[nLineSmartBOLFieldID] = nNumericValue;
                                                                        } else {
                                                                            nStrJSLine[nLineSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                                        }
                                                                    }
                                                                    nCustomerFlg = true;
                                                                }
                                                            }
                                                        }
                                                    }
                                                    if(nLineNetSuiteRecordType == "company")
                                                    {
                                                        if(nCompanyFlg == true) {
                                                            nStrJSLine[nLineSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                        }
                                                        else
                                                        {
                                                            nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                            nStrJSLine[nLineSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nLineNetSuiteBodyFieldID });
                                                            nCompanyFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                            nLineItems.push(nStrJSLine);
                        }
                    }
                    nStrJSData["lineitem"] = nLineItems;
                }
            }
            if(nRecType == "salesorder")
            {
                if(nIntegrationSetupDetails['salesord_shipment_header_fields'].length > 0)
                {
                    log.debug({ title: strDebugTitle, details: 'nIntegrationSetupDetails [salesord_shipment_header_fields] : '});
                    for(var i=0; i<nIntegrationSetupDetails['salesord_shipment_header_fields'].length; i++)
                    {
                        var nSmartBOLFieldID = nIntegrationSetupDetails['salesord_shipment_header_fields'][i].custpage_smartbol_salesord_shipment_detail_fields;
                        var nNetSuiteFieldID = nIntegrationSetupDetails['salesord_shipment_header_fields'][i].custpage_smartbol_salesord_netsuite_fields;
                        var nStaticFieldValue = nIntegrationSetupDetails['salesord_shipment_header_fields'][i].custpage_smartbol_salesord_static_value_fields;
                        if(isThereValue(nSmartBOLFieldID))
                        {
                            if((isThereValue(nNetSuiteFieldID) == false) && (isThereValue(nStaticFieldValue) == false)) {
                                //nStrJSData[nSmartBOLFieldID] = null;
                            }
                            else
                            {
                                if(isThereValue(nStaticFieldValue)) {
                                    nStrJSData[nSmartBOLFieldID] = nStaticFieldValue;
                                }
                                else if(isThereValue(nNetSuiteFieldID))
                                {
                                    var nNetSuiteRecordType = nNetSuiteFieldID.toString().split("___")[0];
                                    if(isThereValue(nNetSuiteRecordType))
                                    {
                                        if(nNetSuiteFieldID.toString().split("___").length == 3)
                                        {
                                            var nNetSuiteSublistID = nNetSuiteFieldID.toString().split("___")[1];
                                            var nNetSuiteSublistFieldID = nNetSuiteFieldID.toString().split("___")[2];
                                            if(nNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nNetSuiteSublistID == "item")
                                                {
                                                    var objNetSuiteSublistField = objRecord.getSublistField({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistField ("+nNetSuiteSublistID+" : "+nNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                    if(isThereValue(objNetSuiteSublistField))
                                                    {
                                                        if(objNetSuiteSublistField.type == "select")
                                                        {
                                                            if(nNetSuiteSublistFieldID == "location")
                                                            {
                                                                var nLocation = objRecord.getSublistText({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                var nLocationNoHierarchy = nLocation.toString().split(" : ");
                                                                nStrJSData[nSmartBOLFieldID] = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //var nSrcLocation = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //nStrJSData[nSmartBOLFieldID] = nSrcLocation.substring(0, 10);
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                        else if(objNetSuiteSublistField.type == "date")
                                                        {
                                                            if(nSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                        } else {
                                                            nStrJSData[nSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                        }
                                                    }
                                                    
                                                }
                                                else
                                                {
                                                    if(nItemFulfillmentAddressFlg == true)
                                                    {
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objItemFulfillmentAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objItemFulfillmentAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                        nItemFulfillmentAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if((nNetSuiteRecordType == "salesorder")  && (nNetSuiteSublistID == "item"))
                                            {
                                                var nCreatedFromID = objRecord.id;
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nNetSuiteSublistID+" : "+nNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nNetSuiteSublistID+" : "+nNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nNetSuiteSublistID, fieldId: nNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerAddressFlg == true)
                                                    {
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objCustomerAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerAddressRecord = getCustomerAddresses(nCustomerID);
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objCustomerAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                        nCustomerAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyAddressFlg == true)
                                                {
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nStrJSData[nSmartBOLFieldID] = objCompanyAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                    }
                                                }
                                                else
                                                {
                                                    objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nStrJSData[nSmartBOLFieldID] = objCompanyAddressRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                    }
                                                    nCompanyAddressFlg = true;
                                                }
                                            }
                                            if(nNetSuiteRecordType == "subsidiary")
                                            {
                                                var nSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                if(isThereValue(nSubsidiaryID))
                                                {
                                                    if(nSubsidiaryFlg == true)
                                                    {
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objSubsidiaryRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSubsidiaryRecord = getSubsidiaryAddresses(nSubsidiaryID);
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nStrJSData[nSmartBOLFieldID] = objSubsidiaryRecord[nNetSuiteSublistID][nNetSuiteSublistFieldID];
                                                        }
                                                        nSubsidiaryFlg = true;
                                                    }
                                                }
                                            }
                                        }
                                        if(nNetSuiteFieldID.toString().split("___").length == 2)
                                        {
                                            var nNetSuiteBodyFieldID = nNetSuiteFieldID.toString().split("___")[1];
                                            if(nNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nNetSuiteBodyFieldID == "tranid")
                                                {
                                                    var nLookupItemFulfillmentFields = search.lookupFields({ type: nNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                    nStrJSData[nSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                }
                                                else
                                                {
                                                    var objNetSuiteBodyField = objRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                    if(isThereValue(objNetSuiteBodyField))
                                                    {
                                                        if(objNetSuiteBodyField.type == "select") {
                                                            nStrJSData[nSmartBOLFieldID] = objRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                        }
                                                        else if(objNetSuiteBodyField.type == "date")
                                                        {
                                                            if(nSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                        } else {
                                                            nStrJSData[nSmartBOLFieldID] = objRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                        }
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "salesorder")
                                            {
                                                var nCreatedFromID = objRecord.id;
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                log.debug({ title: strDebugTitle, details: "nCustomerID: "+ nCustomerID});
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerRecord = record.load({ type: nNetSuiteRecordType, id: nCustomerID, isDynamic: true });
                                                        log.debug({title: strDebugTitle, details: "objCustomerRecord: "+objCustomerRecord});
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nStrJSData[nSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSData[nSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nStrJSData[nSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                            }
                                                            nCustomerFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyFlg == true) {
                                                    nStrJSData[nSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                }
                                                else
                                                {
                                                    nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                    nStrJSData[nSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nNetSuiteBodyFieldID });
                                                    nCompanyFlg = true;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                if(nIntegrationSetupDetails['salesord_shipper_address_block'].length > 0)
                {
                    log.debug({ title: strDebugTitle, details: 'nIntegrationSetupDetails [salesord_shipper_address_block] : ' });
                    var nShipperAddressJS = {};
                    for(var j=0; j<nIntegrationSetupDetails['salesord_shipper_address_block'].length; j++)
                    {
                        var nShipperSmartBOLFieldID = nIntegrationSetupDetails['salesord_shipper_address_block'][j].custpage_smartbol_salesord_shipper_address_fields;
                        var nShipperNetSuiteFieldID = nIntegrationSetupDetails['salesord_shipper_address_block'][j].custpage_smartbol_salesord_address_ns_fields;
                        var nShipperStaticFieldValue = nIntegrationSetupDetails['salesord_shipper_address_block'][j].custpage_smartbol_salesord_address_static_fields;
                        if(isThereValue(nShipperSmartBOLFieldID))
                        {
                            if((!isThereValue(nShipperNetSuiteFieldID)) && (!isThereValue(nShipperStaticFieldValue))) {
                                //nShipperAddressJS[nShipperSmartBOLFieldID] = null;
                            }
                            else
                            {
                                if(isThereValue(nShipperStaticFieldValue)) {
                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nShipperStaticFieldValue;
                                }
                                else if(isThereValue(nShipperNetSuiteFieldID))
                                {
                                    var nShipperNetSuiteRecordType = nShipperNetSuiteFieldID.toString().split("___")[0];
                                    if(isThereValue(nShipperNetSuiteRecordType))
                                    {
                                        if(nShipperNetSuiteFieldID.toString().split("___").length == 3)
                                        {
                                            var nShipperNetSuiteSublistID = nShipperNetSuiteFieldID.toString().split("___")[1];
                                            var nShipperNetSuiteSublistFieldID = nShipperNetSuiteFieldID.toString().split("___")[2];
                                            if(nShipperNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nShipperNetSuiteSublistID == "item")
                                                {
                                                    var objNetSuiteSublistField = objRecord.getSublistField({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistField ("+nShipperNetSuiteSublistID+" : "+nShipperNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                    if(isThereValue(objNetSuiteSublistField))
                                                    {
                                                        if(objNetSuiteSublistField.type == "select")
                                                        {
                                                            if(nShipperNetSuiteSublistFieldID == "location")
                                                            {
                                                                var nLocation = objRecord.getSublistText({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                var nLocationNoHierarchy = nLocation.toString().split(" : ");
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //var nSrcLocation = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //nShipperAddressJS[nShipperSmartBOLFieldID] = nSrcLocation.substring(0, 10);
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                        else if(objNetSuiteSublistField.type == "date")
                                                        {
                                                            if(nShipperSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                        } else {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                        }
                                                    }
                                                }
                                                else
                                                {
                                                    if(nItemFulfillmentAddressFlg == true)
                                                    {
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objItemFulfillmentAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objItemFulfillmentAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                        nItemFulfillmentAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if((nShipperNetSuiteRecordType == "salesorder")  && (nShipperNetSuiteSublistID == "item"))
                                            {
                                                var nCreatedFromID = objRecord.id;
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nShipperNetSuiteSublistID+" : "+nShipperNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nShipperNetSuiteSublistID+" : "+nShipperNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nShipperNetSuiteSublistID, fieldId: nShipperNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerAddressFlg == true)
                                                    {
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerAddressRecord = getCustomerAddresses(nCustomerID);
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                        nCustomerAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyAddressFlg == true)
                                                {
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nShipperAddressJS[nShipperSmartBOLFieldID] = objCompanyAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                    }
                                                }
                                                else
                                                {
                                                    objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nShipperAddressJS[nShipperSmartBOLFieldID] = objCompanyAddressRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                    }
                                                    nCompanyAddressFlg = true;
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "subsidiary")
                                            {
                                                var nSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                if(isThereValue(nSubsidiaryID))
                                                {
                                                    if(nSubsidiaryFlg == true)
                                                    {
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objSubsidiaryRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSubsidiaryRecord = getSubsidiaryAddresses(nSubsidiaryID);
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objSubsidiaryRecord[nShipperNetSuiteSublistID][nShipperNetSuiteSublistFieldID];
                                                        }
                                                        nSubsidiaryFlg = true;
                                                    }
                                                }
                                            }
                                            if (nShipperNetSuiteRecordType == "salesorder") {
                                                var nCreatedFromID = objRecord.id;
                                            
                                                if (isThereValue(nCreatedFromID)) {
                                                    if (nShipperNetSuiteSublistID == "shipping_address") {
                                                        if (nSalesOrdFlg = true) { 
                                                            objSalesOrdRecord = getSalesOrderAddresses(nCreatedFromID); 
                                                        }
                                                        if (Object.keys(objSalesOrdRecord).length > 0 && objSalesOrdRecord["shipping_address"]) {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord["shipping_address"][nShipperNetSuiteSublistFieldID];
                                                        } else {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = null;
                                                        }
                                                    }
                                                } else {
                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = null;
                                                }
                                            }
                                        }
                                        if(nShipperNetSuiteFieldID.toString().split("___").length == 2)
                                        {
                                            var nShipperNetSuiteBodyFieldID = nShipperNetSuiteFieldID.toString().split("___")[1];
                                            if(nShipperNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nShipperNetSuiteBodyFieldID == "tranid")
                                                {
                                                    var nLookupItemFulfillmentFields = search.lookupFields({ type: nShipperNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                }
                                                else
                                                {
                                                    var objNetSuiteBodyField = objRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                    if(isThereValue(objNetSuiteBodyField))
                                                    {
                                                        if(objNetSuiteBodyField.type == "select") {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        }
                                                        else if(objNetSuiteBodyField.type == "date")
                                                        {
                                                            if(nShipperSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                        } else {
                                                            nShipperAddressJS[nShipperSmartBOLFieldID] = objRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        }
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "salesorder")
                                            {
                                                var nCreatedFromID = objRecord.id;
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerRecord = record.load({ type: nNetSuiteRecordType, id: nCustomerID, isDynamic: true });
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nShipperNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nShipperNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nShipperAddressJS[nShipperSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                            }
                                                            nCustomerFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nShipperNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyFlg == true) {
                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                }
                                                else
                                                {
                                                    nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                    nShipperAddressJS[nShipperSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nShipperNetSuiteBodyFieldID });
                                                    nCompanyFlg = true;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    nStrJSData["shipper"] = nShipperAddressJS;
                }
                if(nIntegrationSetupDetails['salesord_consignee_address_block'].length > 0)
                {
                    log.debug({ title: strDebugTitle, details: 'nIntegrationSetupDetails [salesord_consignee_address_block] : ' });
                    var nConsigneeAddressJS = {};
                    for(var x=0; x<nIntegrationSetupDetails['salesord_consignee_address_block'].length; x++)
                    {
                        var nConsigneeSmartBOLFieldID = nIntegrationSetupDetails['salesord_consignee_address_block'][x].custpage_smartbol_salesord_consign_address_fields;
                        var nConsigneeNetSuiteFieldID = nIntegrationSetupDetails['salesord_consignee_address_block'][x].custpage_smartbol_salesord_consig_netsuite_fields;
                        var nConsigneeStaticFieldValue = nIntegrationSetupDetails['salesord_consignee_address_block'][x].custpage_smartbol_salesord_consigne_static_fields;
                        if(isThereValue(nConsigneeSmartBOLFieldID))
                        {
                            if((!isThereValue(nConsigneeNetSuiteFieldID)) && (!isThereValue(nConsigneeStaticFieldValue))) {
                                //nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = null;
                            }
                            else
                            {
                                if(isThereValue(nConsigneeStaticFieldValue)) {
                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nConsigneeStaticFieldValue;
                                }
                                else if(isThereValue(nConsigneeNetSuiteFieldID))
                                {
                                    var nConsigneeNetSuiteRecordType = nConsigneeNetSuiteFieldID.toString().split("___")[0];
                                    if(isThereValue(nConsigneeNetSuiteRecordType))
                                    {
                                        if(nConsigneeNetSuiteFieldID.toString().split("___").length == 3)
                                        {
                                            var nConsigneeNetSuiteSublistID = nConsigneeNetSuiteFieldID.toString().split("___")[1];
                                            var nConsigneeNetSuiteSublistFieldID = nConsigneeNetSuiteFieldID.toString().split("___")[2];
                                            if(nConsigneeNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nConsigneeNetSuiteSublistID == "item")
                                                {
                                                    var objNetSuiteSublistField = objRecord.getSublistField({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistField ("+nConsigneeNetSuiteSublistID+" : "+nConsigneeNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                    if(isThereValue(objNetSuiteSublistField))
                                                    {
                                                        if(objNetSuiteSublistField.type == "select")
                                                        {
                                                            if(nConsigneeNetSuiteSublistFieldID == "location")
                                                            {
                                                                var nLocation = objRecord.getSublistText({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                var nLocationNoHierarchy = nLocation.toString().split(" : ");
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //var nSrcLocation = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSrcLocation.substring(0, 10);
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                        else if(objNetSuiteSublistField.type == "date")
                                                        {
                                                            if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                        } else {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                        }
                                                    }
                                                }
                                                else
                                                {
                                                    if(nItemFulfillmentAddressFlg == true)
                                                    {
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objItemFulfillmentAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objItemFulfillmentAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                        nItemFulfillmentAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if((nConsigneeNetSuiteRecordType == "salesorder")  && (nConsigneeNetSuiteSublistID == "item"))
                                            {
                                                var nCreatedFromID = objRecord.id;
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nConsigneeNetSuiteSublistID+" : "+nConsigneeNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nConsigneeNetSuiteSublistID+" : "+nConsigneeNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nConsigneeNetSuiteSublistID, fieldId: nConsigneeNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "customer")
                                            {
                                                var nConsigneeCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nConsigneeCustomerID))
                                                {
                                                    if(nCustomerAddressFlg == true)
                                                    {
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerAddressRecord = getCustomerAddresses(nConsigneeCustomerID);
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                        nCustomerAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyAddressFlg == true)
                                                {
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCompanyAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                    }
                                                }
                                                else
                                                {
                                                    objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCompanyAddressRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                    }
                                                    nCompanyAddressFlg = true;
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "subsidiary")
                                            {
                                                var nConsigneeSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                if(isThereValue(nConsigneeSubsidiaryID))
                                                {
                                                    if(nSubsidiaryFlg == true)
                                                    {
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSubsidiaryRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSubsidiaryRecord = getSubsidiaryAddresses(nConsigneeSubsidiaryID);
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSubsidiaryRecord[nConsigneeNetSuiteSublistID][nConsigneeNetSuiteSublistFieldID];
                                                        }
                                                        nSubsidiaryFlg = true;
                                                    }
                                                }
                                            }
                                            if (nConsigneeNetSuiteRecordType == "salesorder") {
                                                var nCreatedFromID = objRecord.id;
                                            
                                                if (isThereValue(nCreatedFromID)) {
                                                    if (nConsigneeNetSuiteSublistID == "shipping_address") {
                                                        if (nSalesOrdFlg = true) { 
                                                            objSalesOrdRecord = getSalesOrderAddresses(nCreatedFromID);
                                                        }
                                                        if (Object.keys(objSalesOrdRecord).length > 0 && objSalesOrdRecord["shipping_address"]) {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord["shipping_address"][nConsigneeNetSuiteSublistFieldID];
                                                        } else {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = null;
                                                        }
                                                    }
                                                } else {
                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = null;
                                                }
                                            }
                                        }
                                        if(nConsigneeNetSuiteFieldID.toString().split("___").length == 2)
                                        {
                                            var nConsigneeNetSuiteBodyFieldID = nConsigneeNetSuiteFieldID.toString().split("___")[1];
                                            if(nConsigneeNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nConsigneeNetSuiteBodyFieldID == "tranid")
                                                {
                                                    var nLookupItemFulfillmentFields = search.lookupFields({ type: nConsigneeNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                }
                                                else
                                                {
                                                    var objNetSuiteBodyField = objRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                    if(isThereValue(objNetSuiteBodyField))
                                                    {
                                                        if(objNetSuiteBodyField.type == "select") {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        }
                                                        else if(objNetSuiteBodyField.type == "date")
                                                        {
                                                            if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                        } else {
                                                            nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        }
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "salesorder")
                                            {
                                                var nCreatedFromID = objRecord.id;
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerRecord = record.load({ type: nNetSuiteRecordType, id: nCustomerID, isDynamic: true });
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nConsigneeNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nConsigneeSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                            }
                                                            nCustomerFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nConsigneeNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyFlg == true) {
                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                }
                                                else
                                                {
                                                    nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                    nConsigneeAddressJS[nConsigneeSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nConsigneeNetSuiteBodyFieldID });
                                                    nCompanyFlg = true;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    nStrJSData["consignee"] = nConsigneeAddressJS;
                }
                if(nIntegrationSetupDetails['salesord_bill_to_address_block'].length > 0)
                {
                    log.debug({ title: strDebugTitle, details: 'nIntegrationSetupDetails [salesord_bill_to_address_block] : ' });
                    var nBillToAddressJS = {};
                    for(var y=0; y<nIntegrationSetupDetails['salesord_bill_to_address_block'].length; y++)
                    {
                        var nBillToSmartBOLFieldID = nIntegrationSetupDetails['salesord_bill_to_address_block'][y].custpage_smartbol_salesord_bill_to_address_fields;
                        var nBillToNetSuiteFieldID = nIntegrationSetupDetails['salesord_bill_to_address_block'][y].custpage_smartbol_salesord_billto_netsuite_fields;
                        var nBillToStaticFieldValue = nIntegrationSetupDetails['salesord_bill_to_address_block'][y].custpage_smartbol_salesord_billto_static_fields;
                        if(isThereValue(nBillToSmartBOLFieldID))
                        {
                            if((!isThereValue(nBillToNetSuiteFieldID)) && (!isThereValue(nBillToStaticFieldValue))) {
                                //nBillToAddressJS[nBillToSmartBOLFieldID] = null;
                            }
                            else
                            {
                                if(isThereValue(nBillToStaticFieldValue)) {
                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nBillToStaticFieldValue;
                                }
                                else if(isThereValue(nBillToNetSuiteFieldID))
                                {
                                    var nBillToNetSuiteRecordType = nBillToNetSuiteFieldID.toString().split("___")[0];
                                    if(isThereValue(nBillToNetSuiteRecordType))
                                    {
                                        if(nBillToNetSuiteFieldID.toString().split("___").length == 3)
                                        {
                                            var nBillToNetSuiteSublistID = nBillToNetSuiteFieldID.toString().split("___")[1];
                                            var nBillToNetSuiteSublistFieldID = nBillToNetSuiteFieldID.toString().split("___")[2];
                                            if(nBillToNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nBillToNetSuiteSublistID == "item")
                                                {
                                                    var objNetSuiteSublistField = objRecord.getSublistField({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistField ("+nBillToNetSuiteSublistID+" : "+nBillToNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                    if(isThereValue(objNetSuiteSublistField))
                                                    {
                                                        if(objNetSuiteSublistField.type == "select")
                                                        {
                                                            if(nBillToNetSuiteSublistFieldID == "location")
                                                            {
                                                                var nLocation = objRecord.getSublistText({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                var nLocationNoHierarchy = nLocation.toString().split(" : ");
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //var nSrcLocation = nLocationNoHierarchy[nLocation.toString().split(" : ").length-1];
                                                                //nBillToAddressJS[nBillToSmartBOLFieldID] = nSrcLocation.substring(0, 10);
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                        else if(objNetSuiteSublistField.type == "date")
                                                        {
                                                            if(nBillToSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                    nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLDateFieldValue = null;
                                                                }
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                            }
                                                        } else {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                        }
                                                    }
                                                }
                                                else
                                                {
                                                    if(nItemFulfillmentAddressFlg == true)
                                                    {
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objItemFulfillmentAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                        if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objItemFulfillmentAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                        nItemFulfillmentAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if((nBillToNetSuiteRecordType == "salesorder")  && (nBillToNetSuiteSublistID == "item"))
                                            {
                                                var nCreatedFromID = objRecord.id;
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nBillToNetSuiteSublistID+" : "+nBillToNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nBillToSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteSublistField = objSalesOrdRecord.getSublistField({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteSublistField ("+nBillToNetSuiteSublistID+" : "+nBillToNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistField) });
                                                        if(isThereValue(objNetSuiteSublistField))
                                                        {
                                                            if(objNetSuiteSublistField.type == "select") {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord.getSublistText({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            else if(objNetSuiteSublistField.type == "date")
                                                            {
                                                                if(nBillToSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLDateFieldValue = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                                    if(isThereValue(nSmartBOLDateFieldValue)) {
                                                                        nSmartBOLDateFieldValue = nSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord.getSublistValue({ sublistId: nBillToNetSuiteSublistID, fieldId: nBillToNetSuiteSublistFieldID, line: 0 });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "customer")
                                            {
                                                var nBillToCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nBillToCustomerID))
                                                {
                                                    if(nCustomerAddressFlg == true)
                                                    {
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerAddressRecord = getCustomerAddresses(nBillToCustomerID);
                                                        if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                        nCustomerAddressFlg = true;
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyAddressFlg == true)
                                                {
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nBillToAddressJS[nBillToSmartBOLFieldID] = objCompanyAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                    }
                                                }
                                                else
                                                {
                                                    objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                    if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                        nBillToAddressJS[nBillToSmartBOLFieldID] = objCompanyAddressRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                    }
                                                    nCompanyAddressFlg = true;
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "subsidiary")
                                            {
                                                var nBillToSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                if(isThereValue(nBillToSubsidiaryID))
                                                {
                                                    if(nSubsidiaryFlg == true)
                                                    {
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objSubsidiaryRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSubsidiaryRecord = getSubsidiaryAddresses(nBillToSubsidiaryID);
                                                        if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objSubsidiaryRecord[nBillToNetSuiteSublistID][nBillToNetSuiteSublistFieldID];
                                                        }
                                                        nSubsidiaryFlg = true;
                                                    }
                                                }
                                            }
                                            if (nBillToNetSuiteRecordType == "salesorder") {
                                                var nCreatedFromID = objRecord.id;
                                            
                                                if (isThereValue(nCreatedFromID)) {
                                                    if (nBillToNetSuiteSublistID == "shipping_address") {
                                                        if (nSalesOrdFlg = true) { 
                                                            objSalesOrdRecord = getSalesOrderAddresses(nCreatedFromID); 
                                                        }
                                                        if (Object.keys(objSalesOrdRecord).length > 0 && objSalesOrdRecord["shipping_address"]) {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objSalesOrdRecord["shipping_address"][nBillToNetSuiteSublistFieldID];
                                                        } else {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = null;
                                                        }
                                                    }
                                                } else {
                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = null;
                                                }
                                            }
                                        } 
                                        if(nBillToNetSuiteFieldID.toString().split("___").length == 2)
                                        {
                                            var nBillToNetSuiteBodyFieldID = nBillToNetSuiteFieldID.toString().split("___")[1];
                                            if(nBillToNetSuiteRecordType == "itemfulfillment")
                                            {
                                                if(nBillToNetSuiteBodyFieldID == "tranid")
                                                {
                                                    var nLookupItemFulfillmentFields = search.lookupFields({ type: nBillToNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                }
                                                else
                                                {
                                                    var objNetSuiteBodyField = objRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                    log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                    if(isThereValue(objNetSuiteBodyField))
                                                    {
                                                        if(objNetSuiteBodyField.type == "select") {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        }
                                                        else if(objNetSuiteBodyField.type == "date")
                                                        {
                                                            if(nBillToSmartBOLFieldID == "apptmntdate")
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                            else
                                                            {
                                                                var nSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                    nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                } else {
                                                                    nSmartBOLBodyDateFieldValue = null;
                                                                }
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                            }
                                                        } else {
                                                            nBillToAddressJS[nBillToSmartBOLFieldID] = objRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        }
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "salesorder")
                                            {
                                                var nCreatedFromID = objRecord.id;
                                                if(isThereValue(nCreatedFromID))
                                                {
                                                    if(nSalesOrdFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nBillToAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objSalesOrdRecord = record.load({ type: nNetSuiteRecordType, id: nCreatedFromID, isDynamic: true });
                                                        var objNetSuiteBodyField = objSalesOrdRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[salesorder] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nBillToAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nShipperSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nShipperSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nShipperSmartBOLFieldID] = objSalesOrdRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            nSalesOrdFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "customer")
                                            {
                                                var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                if(isThereValue(nCustomerID))
                                                {
                                                    if(nCustomerFlg == true)
                                                    {
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nBillToSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                        }
                                                    }
                                                    else
                                                    {
                                                        objCustomerRecord = record.load({ type: nNetSuiteRecordType, id: nCustomerID, isDynamic: true });
                                                        var objNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nBillToNetSuiteBodyFieldID });
                                                        log.debug({ title: strDebugTitle, details: "[customer] objNetSuiteBodyField ("+nBillToNetSuiteBodyFieldID+") : "+JSON.stringify(objNetSuiteBodyField) });
                                                        if(isThereValue(objNetSuiteBodyField))
                                                        {
                                                            if(objNetSuiteBodyField.type == "select") {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            else if(objNetSuiteBodyField.type == "date")
                                                            {
                                                                if(nBillToSmartBOLFieldID == "apptmntdate")
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString();
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    var nSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                                    if(isThereValue(nSmartBOLBodyDateFieldValue)) {
                                                                        nSmartBOLBodyDateFieldValue = nSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nSmartBOLBodyDateFieldValue;
                                                                }
                                                            } else {
                                                                nBillToAddressJS[nBillToSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                            }
                                                            nCustomerFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                            if(nBillToNetSuiteRecordType == "company")
                                            {
                                                if(nCompanyFlg == true) {
                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                }
                                                else
                                                {
                                                    nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                    nBillToAddressJS[nBillToSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nBillToNetSuiteBodyFieldID });
                                                    nCompanyFlg = true;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    nStrJSData["billto"] = nBillToAddressJS;
                }
                if(nIntegrationSetupDetails["salesord_shipment_line_item_fields"].length > 0)
                {
                    log.debug({ title: strDebugTitle, details: `nIntegrationSetupDetails [salesord_shipment_line_item_fields] : ` });
                    var nSOLineItems = [];
                    var nSOLineCount = objRecord.getLineCount({ sublistId: "item" });
                    if(nSOLineCount > 0)
                    {
                        for(var nSOLineIdx=0; nSOLineIdx<nSOLineCount; nSOLineIdx++)
                        {
                            var nStrJSSOLine = {};
                            for(var z=0; z<nIntegrationSetupDetails["salesord_shipment_line_item_fields"].length; z++)
                            {
                                var nSOLineSmartBOLFieldID = nIntegrationSetupDetails["salesord_shipment_line_item_fields"][z].custpage_smartbol_salesord_line_item_fields;
                                var nSOLineNetSuiteFieldID = nIntegrationSetupDetails["salesord_shipment_line_item_fields"][z].custpage_smartbol_salesord_line_netsuite_fields;
                                var nSOLineStaticFieldValue = nIntegrationSetupDetails["salesord_shipment_line_item_fields"][z].custpage_smartbol_salesord_line_static_fields;
                                if(isThereValue(nSOLineSmartBOLFieldID))
                                {
                                    if((isThereValue(nSOLineNetSuiteFieldID) == false) && (isThereValue(nSOLineStaticFieldValue) == false)) {
                                        //nStrJSSOLine[nSOLineSmartBOLFieldID] = null;
                                    }
                                    else
                                    {
                                        if(isThereValue(nSOLineStaticFieldValue)) {
                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = nSOLineStaticFieldValue;
                                        }
                                        else if(isThereValue(nSOLineNetSuiteFieldID))
                                        {
                                            var nSOLineNetSuiteRecordType = nSOLineNetSuiteFieldID.toString().split("___")[0];
                                            if(isThereValue(nSOLineNetSuiteRecordType))
                                            {
                                                if(nSOLineNetSuiteFieldID.toString().split("___").length == 3)
                                                {
                                                    var nSOLineNetSuiteSublistID = nSOLineNetSuiteFieldID.toString().split("___")[1];
                                                    var nSOLineNetSuiteSublistFieldID = nSOLineNetSuiteFieldID.toString().split("___")[2];
                                                    if(nSOLineNetSuiteRecordType == "itemfulfillment")
                                                    {
                                                        if(nSOLineNetSuiteSublistID == "item")
                                                        {
                                                            var objNetSuiteSublistSOLineField = objRecord.getSublistField({ sublistId: nSOLineNetSuiteSublistID, fieldId: nSOLineNetSuiteSublistFieldID, line: nSOLineIdx });
                                                            log.debug({ title: strDebugTitle, details: "[itemfulfillment] objNetSuiteSublistSOLineField ("+nSOLineNetSuiteSublistID+" : "+nSOLineNetSuiteSublistFieldID+") : "+JSON.stringify(objNetSuiteSublistSOLineField) });
                                                            if(isThereValue(objNetSuiteSublistSOLineField))
                                                            {
                                                                if(objNetSuiteSublistSOLineField.type == "select") {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = objRecord.getSublistText({ sublistId: nSOLineNetSuiteSublistID, fieldId: nSOLineNetSuiteSublistFieldID, line: nSOLineIdx });
                                                                }
                                                                else if(objNetSuiteSublistSOLineField.type == "date")
                                                                {
                                                                    var nSOLineSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nSOLineNetSuiteSublistID, fieldId: nSOLineNetSuiteSublistFieldID, line: nSOLineIdx });
                                                                    if(isThereValue(nSOLineSmartBOLDateFieldValue)) {
                                                                        nSOLineSmartBOLDateFieldValue = nSOLineSmartBOLDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nSOLineSmartBOLDateFieldValue = null;
                                                                    }
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = nSOLineSmartBOLDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    if(nSOLineSmartBOLFieldID == "units")
                                                                    {
                                                                        var nNumericValue = 0;
                                                                        var nSOLineSmartBOLDateFieldValue = objRecord.getSublistValue({ sublistId: nSOLineNetSuiteSublistID, fieldId: nSOLineNetSuiteSublistFieldID, line: nSOLineIdx });
                                                                        var nNumValue = Number(nSOLineSmartBOLDateFieldValue);
                                                                        if(!Number.isNaN(nNumValue)) {
                                                                            nNumericValue = nNumValue.toFixed();
                                                                        }
                                                                        nStrJSSOLine[nSOLineSmartBOLFieldID] = nNumericValue;
                                                                    } else {
                                                                        nStrJSSOLine[nSOLineSmartBOLFieldID] = objRecord.getSublistValue({ sublistId: nSOLineNetSuiteSublistID, fieldId: nSOLineNetSuiteSublistFieldID, line: nSOLineIdx });
                                                                    }
                                                                }
                                                            }
                                                        }
                                                        else
                                                        {
                                                            if(nItemFulfillmentAddressFlg == true)
                                                            {
                                                                if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = objItemFulfillmentAddressRecord[nSOLineNetSuiteSublistID][nSOLineNetSuiteSublistFieldID];
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objItemFulfillmentAddressRecord = getItemFulfillmentAddresses(nRecID);
                                                                if(Object.keys(objItemFulfillmentAddressRecord).length > 0) {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = objItemFulfillmentAddressRecord[nSOLineNetSuiteSublistID][nSOLineNetSuiteSublistFieldID];
                                                                }
                                                                nItemFulfillmentAddressFlg = true;
                                                            }
                                                        }
                                                    }
                                                    if((nSOLineNetSuiteRecordType == "salesorder")  && (nSOLineNetSuiteSublistID == "item"))
                                                    {
                                                        var fieldValue = objRecord.getSublistValue({ sublistId: nSOLineNetSuiteSublistID, fieldId: nSOLineNetSuiteSublistFieldID, line: nSOLineIdx });
    
                                                        if (isThereValue(fieldValue)) {
                                                            if (nSOLineSmartBOLFieldID == "units") {
                                                                var nNumericValue = 0;
                                                                var nNumValue = Number(fieldValue);
                                                                if (!Number.isNaN(nNumValue)) {
                                                                    nNumericValue = nNumValue.toFixed();
                                                                }
                                                                nStrJSSOLine[nSOLineSmartBOLFieldID] = nNumericValue;
                                                            } else if (fieldValue instanceof Date) {
                                                                nStrJSSOLine[nSOLineSmartBOLFieldID] = fieldValue.toISOString().split("T")[0];
                                                            } else {
                                                                nStrJSSOLine[nSOLineSmartBOLFieldID] = fieldValue;
                                                            }
                                                        }
                                                    }
                                                    if(nSOLineNetSuiteRecordType == "customer")
                                                    {
                                                        var nCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                        if(isThereValue(nCustomerID))
                                                        {
                                                            if(nCustomerAddressFlg == true)
                                                            {
                                                                if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = objCustomerAddressRecord[nSOLineNetSuiteSublistID][nSOLineNetSuiteSublistFieldID];
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objCustomerAddressRecord = getCustomerAddresses(nCustomerID);
                                                                if(Object.keys(objCustomerAddressRecord).length > 0) {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = objCustomerAddressRecord[nSOLineNetSuiteSublistID][nSOLineNetSuiteSublistFieldID];
                                                                }
                                                                nCustomerAddressFlg = true;
                                                            }
                                                        }
                                                    }
                                                    if(nSOLineNetSuiteRecordType == "company")
                                                    {
                                                        if(nCompanyAddressFlg == true)
                                                        {
                                                            if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                                nStrJSSOLine[nSOLineSmartBOLFieldID] = objCompanyAddressRecord[nSOLineNetSuiteSublistID][nSOLineNetSuiteSublistFieldID];
                                                            }
                                                        }
                                                        else
                                                        {
                                                            objCompanyAddressRecord = getSubsidiaryAddresses("company");
                                                            if(Object.keys(objCompanyAddressRecord).length > 0) {
                                                                nStrJSSOLine[nSOLineSmartBOLFieldID] = objCompanyAddressRecord[nSOLineNetSuiteSublistID][nSOLineNetSuiteSublistFieldID];
                                                            }
                                                            nCompanyAddressFlg = true;
                                                        }
                                                    }
                                                    if(nSOLineNetSuiteRecordType == "subsidiary")
                                                    {
                                                        var nSubsidiaryID = objRecord.getValue({ fieldId: "subsidiary" });
                                                        if(isThereValue(nSubsidiaryID))
                                                        {
                                                            if(nSubsidiaryFlg == true)
                                                            {
                                                                if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = objSubsidiaryRecord[nSOLineNetSuiteSublistID][nSOLineNetSuiteSublistFieldID];
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objSubsidiaryRecord = getSubsidiaryAddresses(nSubsidiaryID);
                                                                if(Object.keys(objSubsidiaryRecord).length > 0) {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = objSubsidiaryRecord[nSOLineNetSuiteSublistID][nSOLineNetSuiteSublistFieldID];
                                                                }
                                                                nSubsidiaryFlg = true;
                                                            }
                                                        }
                                                    }
                                                    if (nSOLineNetSuiteRecordType == "salesorder") {
                                                        var nCreatedFromID = objRecord.id;
                                                    
                                                        if (isThereValue(nCreatedFromID)) {
                                                            if (nSOLineNetSuiteSublistID == "shipping_address") {
                                                                if (nSalesOrdFlg = true) { 
                                                                    objSalesOrdRecord = getSalesOrderAddresses(nCreatedFromID); 
                                                                }
                                                                if (Object.keys(objSalesOrdRecord).length > 0 && objSalesOrdRecord["shipping_address"]) {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = objSalesOrdRecord["shipping_address"][nSOLineNetSuiteSublistFieldID];
                                                                } else {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = null;
                                                                }
                                                            }
                                                        } else {
                                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = null;
                                                        }
                                                    }
                                                }
                                                if(nSOLineNetSuiteFieldID.toString().split("___").length == 2)
                                                {
                                                    var nSOLineNetSuiteBodyFieldID = nSOLineNetSuiteFieldID.toString().split("___")[1];
                                                    if(nSOLineNetSuiteRecordType == "itemfulfillment")
                                                    {
                                                        if(nSOLineNetSuiteBodyFieldID == "tranid")
                                                        {
                                                            var nLookupItemFulfillmentFields = search.lookupFields({ type: nSOLineNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = isNull((nLookupItemFulfillmentFields.tranid == "To Be Generated") ? "" : nLookupItemFulfillmentFields.tranid);
                                                        }
                                                        else
                                                        {
                                                            var objLineNetSuiteBodyField = objRecord.getField({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                            log.debug({ title: strDebugTitle, details: "[itemfulfillment] objLineNetSuiteBodyField ("+nSOLineNetSuiteBodyFieldID+") : "+JSON.stringify(objLineNetSuiteBodyField) });
                                                            if(isThereValue(objLineNetSuiteBodyField))
                                                            {
                                                                if(objLineNetSuiteBodyField.type == "select") {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = objRecord.getText({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                }
                                                                else if(objLineNetSuiteBodyField.type == "date")
                                                                {
                                                                    var nLineSmartBOLBodyDateFieldValue = objRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                    if(isThereValue(nLineSmartBOLBodyDateFieldValue)) {
                                                                        nLineSmartBOLBodyDateFieldValue = nLineSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                    } else {
                                                                        nLineSmartBOLBodyDateFieldValue = null;
                                                                    }
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = nLineSmartBOLBodyDateFieldValue;
                                                                }
                                                                else
                                                                {
                                                                    if(nSOLineSmartBOLFieldID == "units")
                                                                    {
                                                                        var nNumericValue = 0;
                                                                        var nSOLineSmartBOLDateFieldValue = objRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                        var nNumValue = Number(nSOLineSmartBOLDateFieldValue);
                                                                        if(!Number.isNaN(nNumValue)) {
                                                                            nNumericValue = nNumValue.toFixed();
                                                                        }
                                                                        nStrJSSOLine[nSOLineSmartBOLFieldID] = nNumericValue;
                                                                    } else {
                                                                        nStrJSSOLine[nSOLineSmartBOLFieldID] = objRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    }
                                                    if (nSOLineNetSuiteRecordType == "salesorder") 
                                                    {
                                                        if (nSOLineNetSuiteBodyFieldID == "tranid" && nSOLineSmartBOLFieldID == "salesorder") {
                                                            var nLookupSalesOrdFields = search.lookupFields({ type: nSOLineNetSuiteRecordType, id: nRecID, columns: ["tranid"] });
                                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = isNull((nLookupSalesOrdFields.tranid == "To Be Generated") ? "" : nLookupSalesOrdFields.tranid);
                                                        } else {
                                                            var bodyFieldValue = objRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                            if (isThereValue(bodyFieldValue)) {
                                                                if (bodyFieldValue instanceof Date) {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = bodyFieldValue.toISOString().split("T")[0];
                                                                } else if (nSOLineSmartBOLFieldID == "units") {
                                                                    var nNumericValue = 0;
                                                                    var nNumValue = Number(bodyFieldValue);
                                                                    if (!Number.isNaN(nNumValue)) {
                                                                        nNumericValue = nNumValue.toFixed();
                                                                    }
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = nNumericValue;
                                                                } else {
                                                                    nStrJSSOLine[nSOLineSmartBOLFieldID] = bodyFieldValue;
                                                                }
                                                            }
                                                        }
                                                    }
                                                    if(nSOLineNetSuiteRecordType == "customer")
                                                    {
                                                        var nLineCustomerID = objRecord.getValue({ fieldId: "entity" });
                                                        if(isThereValue(nLineCustomerID))
                                                        {
                                                            if(nCustomerFlg == true)
                                                            {
                                                                var objLineNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                log.debug({ title: strDebugTitle, details: "[customer] objLineNetSuiteBodyField ("+nSOLineNetSuiteBodyFieldID+") : "+JSON.stringify(objLineNetSuiteBodyField) });
                                                                if(isThereValue(objLineNetSuiteBodyField))
                                                                {
                                                                    if(objLineNetSuiteBodyField.type == "select") {
                                                                        nStrJSSOLine[nSOLineSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                    }
                                                                    else if(objLineNetSuiteBodyField.type == "date")
                                                                    {
                                                                        var nLineSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                        if(isThereValue(nLineSmartBOLBodyDateFieldValue)) {
                                                                            nLineSmartBOLBodyDateFieldValue = nLineSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                        } else {
                                                                            nLineSmartBOLBodyDateFieldValue = null;
                                                                        }
                                                                        nStrJSSOLine[nSOLineSmartBOLFieldID] = nLineSmartBOLBodyDateFieldValue;
                                                                    }
                                                                    else
                                                                    {
                                                                        if(nSOLineSmartBOLFieldID == "units")
                                                                        {
                                                                            var nNumericValue = 0;
                                                                            var nSOLineSmartBOLDateFieldValue = objCustomerRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                            var nNumValue = Number(nSOLineSmartBOLDateFieldValue);
                                                                            if(!Number.isNaN(nNumValue)) {
                                                                                nNumericValue = nNumValue.toFixed();
                                                                            }
                                                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = nNumericValue;
                                                                        } else {
                                                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                            else
                                                            {
                                                                objCustomerRecord = record.load({ type: nSOLineNetSuiteRecordType, id: nLineCustomerID, isDynamic: true });
                                                                var objLineNetSuiteBodyField = objCustomerRecord.getField({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                log.debug({ title: strDebugTitle, details: "[customer] objLineNetSuiteBodyField ("+nSOLineNetSuiteBodyFieldID+") : "+JSON.stringify(objLineNetSuiteBodyField) });
                                                                if(isThereValue(objLineNetSuiteBodyField))
                                                                {
                                                                    if(objLineNetSuiteBodyField.type == "select") {
                                                                        nStrJSSOLine[nSOLineSmartBOLFieldID] = objCustomerRecord.getText({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                    }
                                                                    else if(objLineNetSuiteBodyField.type == "date")
                                                                    {
                                                                        var nLineSmartBOLBodyDateFieldValue = objCustomerRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                        if(isThereValue(nLineSmartBOLBodyDateFieldValue)) {
                                                                            nLineSmartBOLBodyDateFieldValue = nLineSmartBOLBodyDateFieldValue.toISOString().split("T")[0];
                                                                        } else {
                                                                            nLineSmartBOLBodyDateFieldValue = null;
                                                                        }
                                                                        nStrJSSOLine[nSOLineSmartBOLFieldID] = nLineSmartBOLBodyDateFieldValue;
                                                                    }
                                                                    else
                                                                    {
                                                                        if(nSOLineSmartBOLFieldID == "units")
                                                                        {
                                                                            var nNumericValue = 0;
                                                                            var nSOLineSmartBOLDateFieldValue = objCustomerRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                            var nNumValue = Number(nSOLineSmartBOLDateFieldValue);
                                                                            if(!Number.isNaN(nNumValue)) {
                                                                                nNumericValue = nNumValue.toFixed();
                                                                            }
                                                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = nNumericValue;
                                                                        } else {
                                                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = objCustomerRecord.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                                        }
                                                                    }
                                                                    nCustomerFlg = true;
                                                                }
                                                            }
                                                        }
                                                    }
                                                    if(nSOLineNetSuiteRecordType == "company")
                                                    {
                                                        if(nCompanyFlg == true) {
                                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                        }
                                                        else
                                                        {
                                                            nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                                                            nStrJSSOLine[nSOLineSmartBOLFieldID] = nConfigObj.getValue({ fieldId: nSOLineNetSuiteBodyFieldID });
                                                            nCompanyFlg = true;
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                            nSOLineItems.push(nStrJSSOLine);
                        }
                    }
                    nStrJSData["lineitem"] = nSOLineItems;
                }
            }  

            rtnData.push(nStrJSData);
        }
        catch(err) {
            log.error({ title: strDebugTitle+" (getShipmentUploadBodyData) Error", details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
        }
        return rtnData;
    }

    function getSubsidiaryAddresses(nSubsidiaryID)
    {
        var rtnData = { "address": {}, "shipping_address": {} };
        try
        {
            var nFilters = [];
            if(nSubsidiaryID == "company") {
                nFilters.push(["parent", "isempty", ""]);
            } else {
                nFilters.push(["internalid", "anyof", nSubsidiaryID]);
            }
            var nSubsidiarySearchResults = search.create({
                type: "subsidiary",
                filters: nFilters,
                columns:
                [
                    search.createColumn({name: "internalid", label: "Internal ID"}),
                    search.createColumn({
                        name: "name",
                        sort: search.Sort.ASC,
                        label: "Name"
                    }),
                    search.createColumn({
                        name: "attention",
                        join: "address",
                        label: "Address :  Attention"
                    }),
                    search.createColumn({
                        name: "addressee",
                        join: "address",
                        label: "Address :  Addressee"
                    }),
                    search.createColumn({
                        name: "address1",
                        join: "address",
                        label: "Address :  Address 1"
                    }),
                    search.createColumn({
                        name: "address2",
                        join: "address",
                        label: "Address :  Address 2"
                    }),
                    search.createColumn({
                        name: "city",
                        join: "address",
                        label: "Address :  City"
                    }),
                    search.createColumn({
                        name: "state",
                        join: "address",
                        label: "Address :  State"
                    }),
                    search.createColumn({
                        name: "zip",
                        join: "address",
                        label: "Address :  Zip"
                    }),
                    search.createColumn({
                        name: "country",
                        join: "address",
                        label: "Address : Country"
                    }),
                    search.createColumn({
                        name: "attention",
                        join: "shippingAddress",
                        label: "Shipping Address : Attention"
                    }),
                    search.createColumn({
                        name: "addressee",
                        join: "shippingAddress",
                        label: "Shipping Address :  Addressee"
                    }),
                    search.createColumn({
                        name: "address1",
                        join: "shippingAddress",
                        label: "Shipping Address :  Address 1"
                    }),
                    search.createColumn({
                        name: "address2",
                        join: "shippingAddress",
                        label: "Shipping Address :  Address 2"
                    }),
                    search.createColumn({
                        name: "city",
                        join: "shippingAddress",
                        label: "Shipping Address :  City"
                    }),
                    search.createColumn({
                        name: "state",
                        join: "shippingAddress",
                        label: "Shipping Address :  State"
                    }),
                    search.createColumn({
                        name: "zip",
                        join: "shippingAddress",
                        label: "Shipping Address :  Zip"
                    }),
                    search.createColumn({
                        name: "country",
                        join: "shippingAddress",
                        label: "Shipping Address : Country"
                    })
                ]
            }).run().getRange({start:0,end:1000});
            log.debug({ title: strDebugTitle, details: "nSubsidiarySearchResults : "+nSubsidiarySearchResults.length });
            if(nSubsidiarySearchResults.length > 0)
            {
                var nSubAddJS = {};
                nSubAddJS["attention"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[2]));
                nSubAddJS["addressee"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[3]));
                nSubAddJS["addr1"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[4]));
                nSubAddJS["addr2"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[5]));
                nSubAddJS["city"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[6]));
                nSubAddJS["state"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[7]));
                nSubAddJS["zip"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[8]));
                nSubAddJS["country"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[9]));
                rtnData["address"] = nSubAddJS;
                var nSubShipJS = {};
                nSubShipJS["attention"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[10]));
                nSubShipJS["addressee"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[11]));
                nSubShipJS["addr1"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[12]));
                nSubShipJS["addr2"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[13]));
                nSubShipJS["city"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[14]));
                nSubShipJS["state"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[15]));
                nSubShipJS["zip"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[16]));
                nSubShipJS["country"] = isNull(nSubsidiarySearchResults[0].getValue(nSubsidiarySearchResults[0].columns[17]));
                rtnData["shipping_address"] = nSubShipJS;
            }
        }
        catch(err) {
            log.error({ title: strDebugTitle+" (getShipmentUploadBodyData) Error", details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
        }
        return rtnData;
    }

    function getItemFulfillmentAddresses(nRecID)
    {
        var rtnData = { "shipping_address": {} };
        try
        {
            var nItemFulfillmentSearchResults = search.create({
                type: "itemfulfillment",
                filters:
                [
                    ["type", "anyof", "ItemShip"], 
                    "AND", 
                    ["mainline", "is", "T"], 
                    "AND", 
                    ["internalid", "anyof", nRecID]
                ],
                columns:
                [
                    search.createColumn({name: "tranid", label: "Document Number"}),
                    search.createColumn({
                        name: "companyname",
                        join: "customer",
                        label: "Company Name"
                    }),
                    search.createColumn({name: "shippingattention", label: "Shipping Attention"}),
                    search.createColumn({name: "shipaddressee", label: "Shipping Addressee"}),
                    search.createColumn({name: "shipaddress1", label: "Shipping Address 1"}),
                    search.createColumn({name: "shipaddress2", label: "Shipping Address 2"}),
                    search.createColumn({name: "shipcity", label: "Shipping City"}),
                    search.createColumn({name: "shipstate", label: "Shipping State/Province"}),
                    search.createColumn({name: "shipzip", label: "Shipping Zip"}),
                    search.createColumn({name: "shipcountry", label: "Shipping Country"})
                ]
            }).run().getRange({start:0,end:1000});
            log.debug({ title: strDebugTitle, details: "nItemFulfillmentSearchResults : "+nItemFulfillmentSearchResults.length });
            if(nItemFulfillmentSearchResults.length > 0)
            {
                var nFulfilShippingAddJS = {};
                nFulfilShippingAddJS["companyname"] = isNull(nItemFulfillmentSearchResults[0].getValue(nItemFulfillmentSearchResults[0].columns[1]));
                nFulfilShippingAddJS["attention"] = isNull(nItemFulfillmentSearchResults[0].getValue(nItemFulfillmentSearchResults[0].columns[2]));
                nFulfilShippingAddJS["addressee"] = isNull(nItemFulfillmentSearchResults[0].getValue(nItemFulfillmentSearchResults[0].columns[3]));
                nFulfilShippingAddJS["addr1"] = isNull(nItemFulfillmentSearchResults[0].getValue(nItemFulfillmentSearchResults[0].columns[4]));
                nFulfilShippingAddJS["addr2"] = isNull(nItemFulfillmentSearchResults[0].getValue(nItemFulfillmentSearchResults[0].columns[5]));
                nFulfilShippingAddJS["city"] = isNull(nItemFulfillmentSearchResults[0].getValue(nItemFulfillmentSearchResults[0].columns[6]));
                nFulfilShippingAddJS["state"] = isNull(nItemFulfillmentSearchResults[0].getValue(nItemFulfillmentSearchResults[0].columns[7]));
                nFulfilShippingAddJS["zip"] = isNull(nItemFulfillmentSearchResults[0].getValue(nItemFulfillmentSearchResults[0].columns[8]));
                nFulfilShippingAddJS["country"] = isNull(nItemFulfillmentSearchResults[0].getValue(nItemFulfillmentSearchResults[0].columns[9]));
                rtnData["shipping_address"] = nFulfilShippingAddJS;
            }
        }
        catch(err) {
            log.error({ title: strDebugTitle+" (getItemFulfillmentAddresses) Error", details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
        }
        return rtnData;
    }

    function getSalesOrderAddresses(nRecID) 
    {
        var rtnData = { "shipping_address": {} };
        try 
        {
            var salesorderSearchResults = search.create({
                type: "salesorder",
                settings: [{"name": "consolidationtype", "value": "ACCTTYPE"}],
                filters: [
                    ["type", "anyof", "SalesOrd"],
                    "AND",
                    ["internalid", "anyof", nRecID],
                    "AND",
                    ["mainline", "is", "T"]
                ],
                columns: [
                    search.createColumn({ name: "tranid", label: "Document Number" }),
                    search.createColumn({ name: "companyname", join: "customerMain", label: "Company Name" }),
                    search.createColumn({ name: "shippingattention", label: "Shipping Attention" }),
                    search.createColumn({ name: "shipaddressee", label: "Shipping Addressee" }),
                    search.createColumn({ name: "shipaddress1", label: "Shipping Address 1" }),
                    search.createColumn({ name: "shipaddress2", label: "Shipping Address 2" }),
                    search.createColumn({ name: "shipcity", label: "Shipping City" }),
                    search.createColumn({ name: "shipstate", label: "Shipping State/Province" }),
                    search.createColumn({ name: "shipzip", label: "Shipping Zip" }),
                    search.createColumn({ name: "shipcountry", label: "Shipping Country" })
                ]
            }).run().getRange({ start: 0, end: 1000 });
            if (salesorderSearchResults.length > 0) {
                var nSalesOrdShippingAddJS = {};
                nSalesOrdShippingAddJS["companyname"] = isNull(salesorderSearchResults[0].getValue(salesorderSearchResults[0].columns[1])); // customerMain.companyname
                nSalesOrdShippingAddJS["attention"] = isNull(salesorderSearchResults[0].getValue(salesorderSearchResults[0].columns[2])); // shippingattention
                nSalesOrdShippingAddJS["addressee"] = isNull(salesorderSearchResults[0].getValue(salesorderSearchResults[0].columns[3])); // shipaddressee
                nSalesOrdShippingAddJS["addr1"] = isNull(salesorderSearchResults[0].getValue(salesorderSearchResults[0].columns[4]));     // shipaddress1
                nSalesOrdShippingAddJS["addr2"] = isNull(salesorderSearchResults[0].getValue(salesorderSearchResults[0].columns[5]));     // shipaddress2
                nSalesOrdShippingAddJS["city"] = isNull(salesorderSearchResults[0].getValue(salesorderSearchResults[0].columns[6]));      // shipcity
                nSalesOrdShippingAddJS["state"] = isNull(salesorderSearchResults[0].getValue(salesorderSearchResults[0].columns[7]));     // shipstate
                nSalesOrdShippingAddJS["zip"] = isNull(salesorderSearchResults[0].getValue(salesorderSearchResults[0].columns[8]));       // shipzip
                nSalesOrdShippingAddJS["country"] = isNull(salesorderSearchResults[0].getValue(salesorderSearchResults[0].columns[9]));   // shipcountry
                rtnData["shipping_address"] = nSalesOrdShippingAddJS;
            }
        } catch (err) {
            log.error({ title: strDebugTitle + " (getSalesOrderAddresses) Error", details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
        }
        return rtnData;
    }

    function getCustomerAddresses(nCustomerID)
    {
        var rtnData = { "shipping_address": {}, "billing_address": {} };
        try
        {
            var nCustomerSearchResults = search.create({
                type: "customer",
                filters: ["internalid", "anyof", nCustomerID],
                columns:
                [
                    search.createColumn({name: "internalid", label: "Internal ID"}),
                    search.createColumn({
                        name: "entityid",
                        sort: search.Sort.ASC,
                        label: "ID"
                    }),
                    search.createColumn({name: "shipattention", label: "Shipping Attention"}),
                    search.createColumn({name: "shipaddressee", label: "Shipping Addressee"}),
                    search.createColumn({name: "shipaddress1", label: "Shipping Address 1"}),
                    search.createColumn({name: "shipaddress2", label: "Shipping Address 2"}),
                    search.createColumn({name: "shipcity", label: "Shipping City"}),
                    search.createColumn({name: "shipstate", label: "Shipping State/Province"}),
                    search.createColumn({name: "shipzip", label: "Shipping Zip"}),
                    search.createColumn({name: "shipcountry", label: "Shipping Country"}),
                    search.createColumn({name: "billattention", label: "Billing Attention"}),
                    search.createColumn({name: "billaddressee", label: "Billing Addressee"}),
                    search.createColumn({name: "billaddress1", label: "Billing Address 1"}),
                    search.createColumn({name: "billaddress2", label: "Billing Address 2"}),
                    search.createColumn({name: "billcity", label: "Billing City"}),
                    search.createColumn({name: "billstate", label: "Billing State/Province"}),
                    search.createColumn({name: "billzipcode", label: "Billing Zip"}),
                    search.createColumn({name: "billcountry", label: "Billing Country"})
                ]
            }).run().getRange({start:0,end:1000});
            log.debug({ title: strDebugTitle, details: "nCustomerSearchResults : "+nCustomerSearchResults.length });
            if(nCustomerSearchResults.length > 0)
            {
                var nCustBillingAddJS = {};
                nCustBillingAddJS["attention"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[2]));
                nCustBillingAddJS["addressee"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[3]));
                nCustBillingAddJS["addr1"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[4]));
                nCustBillingAddJS["addr2"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[5]));
                nCustBillingAddJS["city"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[6]));
                nCustBillingAddJS["state"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[7]));
                nCustBillingAddJS["zip"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[8]));
                nCustBillingAddJS["country"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[9]));
                rtnData["shipping_address"] = nCustBillingAddJS;
                var nCustShippingAddJS = {};
                nCustShippingAddJS["attention"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[10]));
                nCustShippingAddJS["addressee"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[11]));
                nCustShippingAddJS["addr1"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[12]));
                nCustShippingAddJS["addr2"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[13]));
                nCustShippingAddJS["city"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[14]));
                nCustShippingAddJS["state"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[15]));
                nCustShippingAddJS["zip"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[16]));
                nCustShippingAddJS["country"] = isNull(nCustomerSearchResults[0].getValue(nCustomerSearchResults[0].columns[17]));
                rtnData["billing_address"] = nCustShippingAddJS;
            }
        }
        catch(err) {
            log.error({ title: strDebugTitle+" (getCustomerAddresses) Error", details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
        }
        return rtnData;
    }

    function isThatRecordCreatedByBulkProcessing(nRecID)
    {
        var rtnData = false;
        try
        {
            var nFilters = [];
            var nCurrentFromANDToDateTime = getCurrentFromANDToDateTime();
            log.debug({ title: strDebugTitle, details: "nCurrentFromANDToDateTime : "+JSON.stringify(nCurrentFromANDToDateTime) });
            nFilters.push(["type", "anyof", "ItemShip"]);
            nFilters.push("AND");
            nFilters.push(["mainline", "is", "T"]);
            nFilters.push("AND");
            nFilters.push(["internalid", "anyof", nRecID]);
            nFilters.push("AND");
            nFilters.push(["systemnotes.type", "is", "F"]);
            nFilters.push("AND");
            nFilters.push(["systemnotes.field", "anyof", "TRANDOC.KSTATUS"]);
            nFilters.push("AND");
            nFilters.push(["systemnotes.context", "anyof", "BLK"]);
            nFilters.push("AND");
            nFilters.push(["systemnotes.newvalue", "is", "Shipped"]);
            nFilters.push("AND");
            nFilters.push(["systemnotes.date", "within", [nCurrentFromANDToDateTime["from_datetime"], nCurrentFromANDToDateTime["to_datetime"]]]);
            try
            {
                var nItemFulfillmentSearchResults = search.create({
                    type: "itemfulfillment",
                    filters: nFilters,
                    columns: [ "internalid" ]
                }).run().getRange({start:0,end:1000});
                if(nItemFulfillmentSearchResults.length > 0) {
                    rtnData = true;
                }
            }
            catch(err) {
                log.debug({ title: strDebugTitle+" (isThatRecordCreatedByBulkProcessing) Search Error", details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
            }
        }
        catch(err) {
            log.error({ title: strDebugTitle+" (isThatRecordCreatedByBulkProcessing) Error", details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
        }
        return rtnData;
    }

    function getCurrentFromANDToDateTime()
    {
        var rtnData = { "from_datetime": "", "to_datetime": "" };
        try
        {
            var objRecInvoice = record.create({ type: record.Type.INVOICE });
            var nTodayDate = objRecInvoice.getValue({ fieldId: "trandate" });
            var nConfigRecObj = config.load({ type: config.Type.COMPANY_INFORMATION });
            var nTimeZone = nConfigRecObj.getValue({ fieldId: "timezone" });
            var nTodayDateTime = format.format({ value: new Date(), type: format.Type.DATETIME, timezone: nTimeZone });
            var nStringHour = "";
            var nStringMinute = "";
            var nStringDayNight = "";
            var nIs12Hours = false;
            var nIs24Hours = false;
            var nIsDashSymbol = false;
            var nIsColonSymbol = false;
            if(nTodayDateTime.toString().split(" ").length > 1)
            {
                if(nTodayDateTime.toString().split(" ").length == 3 || nTodayDateTime.toString().split(" ").length == 5) //12 hrs
                {
                    nIs12Hours = true;
                    var nStringTime =  nTodayDateTime.toString().split(" ")[nTodayDateTime.toString().split(" ").length-2];
                    if(nStringTime.split(":").length == 3)
                    {
                        nIsColonSymbol = true;
                        nStringHour = nStringTime.split(":")[0];
                        nStringMinute = nStringTime.split(":")[1];
                    }
                    else if(nStringTime.split("-").length == 3)
                    {
                        nIsDashSymbol = true;
                        nStringHour = nStringTime.split("-")[0];
                        nStringMinute = nStringTime.split("-")[1];
                    }
                    nStringDayNight = nTodayDateTime.toString().split(" ")[nTodayDateTime.toString().split(" ").length-1];
                }
                if(nTodayDateTime.toString().split(" ").length == 2 || nTodayDateTime.toString().split(" ").length == 4) //24 hrs
                {
                    nIs24Hours = true;
                    var nStringTime =  nTodayDateTime.toString().split(" ")[nTodayDateTime.toString().split(" ").length-1];
                    if(nStringTime.split(":").length == 3)
                    {
                        nIsColonSymbol = true;
                        nStringHour = nStringTime.split(":")[0];
                        nStringMinute = nStringTime.split(":")[1];
                    }
                    else if(nStringTime.split("-").length == 3)
                    {
                        nIsDashSymbol = true;
                        nStringHour = nStringTime.split("-")[0];
                        nStringMinute = nStringTime.split("-")[1];
                    }
                }
            }
            var nTodayDateFormat = format.format({ value: nTodayDate, type: format.Type.DATE, timezone: nTimeZone });
            var nFromCurrentDateTime = "";
            var nToCurrentDateTime = "";
            if(nIsColonSymbol == true)
            {
                if(nIs12Hours == true)
                {
                    var nFromStringMinute = Number(nStringMinute)-1;
                    if (nFromStringMinute < 10) {
                        nFromStringMinute = 0 + nFromStringMinute.toString();
                    } else {
                        nFromStringMinute = nFromStringMinute.toString();
                    }
                    var nToStringMinute = Number(nStringMinute)+1;
                    if(nToStringMinute == 60) {
                        nToStringMinute = 59;
                    }
                    if (nToStringMinute < 10) {
                        nToStringMinute = 0 + nToStringMinute.toString();
                    } else {
                        nToStringMinute = nToStringMinute.toString();
                    }
                    nFromCurrentDateTime = nTodayDateFormat+" "+nStringHour+":"+nFromStringMinute+" "+nStringDayNight;
                    nToCurrentDateTime = nTodayDateFormat+" "+nStringHour+":"+nToStringMinute+" "+nStringDayNight;
                }
                if(nIs24Hours == true)
                {
                    var nFromStringMinute = Number(nStringMinute)-1;
                    if (nFromStringMinute < 10) {
                        nFromStringMinute = 0 + nFromStringMinute.toString();
                    } else {
                        nFromStringMinute = nFromStringMinute.toString();
                    }
                    var nToStringMinute = Number(nStringMinute)+1;
                    if(nToStringMinute == 60) {
                        nToStringMinute = 59;
                    }
                    if (nToStringMinute < 10) {
                        nToStringMinute = 0 + nToStringMinute.toString();
                    } else {
                        nToStringMinute = nToStringMinute.toString();
                    }
                    nFromCurrentDateTime = nTodayDateFormat+" "+nStringHour+":"+nFromStringMinute;
                    nToCurrentDateTime = nTodayDateFormat+" "+nStringHour+":"+nToStringMinute;
                }
            }
            if(nIsDashSymbol == true)
            {
                if(nIs12Hours == true)
                {
                    var nFromStringMinute = Number(nStringMinute)-1;
                    if (nFromStringMinute < 10) {
                        nFromStringMinute = 0 + nFromStringMinute.toString();
                    } else {
                        nFromStringMinute = nFromStringMinute.toString();
                    }
                    var nToStringMinute = Number(nStringMinute)+1;
                    if(nToStringMinute == 60) {
                        nToStringMinute = 59;
                    }
                    if (nToStringMinute < 10) {
                        nToStringMinute = 0 + nToStringMinute.toString();
                    } else {
                        nToStringMinute = nToStringMinute.toString();
                    }
                    nFromCurrentDateTime = nTodayDateFormat+" "+nStringHour+"-"+nFromStringMinute+" "+nStringDayNight;
                    nToCurrentDateTime = nTodayDateFormat+" "+nStringHour+"-"+nToStringMinute+" "+nStringDayNight;
                }
                if(nIs24Hours == true)
                {
                    var nFromStringMinute = Number(nStringMinute)-1;
                    if (nFromStringMinute < 10) {
                        nFromStringMinute = 0 + nFromStringMinute.toString();
                    } else {
                        nFromStringMinute = nFromStringMinute.toString();
                    }
                    var nToStringMinute = Number(nStringMinute)+1;
                    if(nToStringMinute == 60) {
                        nToStringMinute = 59;
                    }
                    if (nToStringMinute < 10) {
                        nToStringMinute = 0 + nToStringMinute.toString();
                    } else {
                        nToStringMinute = nToStringMinute.toString();
                    }
                    nFromCurrentDateTime = nTodayDateFormat+" "+nStringHour+"-"+nFromStringMinute;
                    nToCurrentDateTime = nTodayDateFormat+" "+nStringHour+"-"+nToStringMinute;
                }
            }
            if(nIsColonSymbol == false && nIsDashSymbol == false) {
                nFromCurrentDateTime = nTodayDateFormat;
                nToCurrentDateTime = nTodayDateFormat;
            }
            rtnData["from_datetime"] = nFromCurrentDateTime;
            rtnData["to_datetime"] = nToCurrentDateTime;
        }
        catch(err) {
            log.error({ title: strDebugTitle+' (getCurrentFromANDToDateTime) Error', details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
        }
        return rtnData;
    }

    function isThereValue(value)
    {
        if (value != null && value != 'null' && value != '' && value != undefined && value != 'undefined' && value != 'NaN' && value != ' ') {
            return true;
        } else {
            return false;
        }
    }

    function isNull(value)
    {
        if (value == null || value == 'null' || value == '' || value == undefined || value == 'undefined' || value == 'NaN' || value == ' ') {
            return null;
        } else {
          return value;
        }
    }

    return {
        getInputData: getInputData,
        map: map,
        summarize: summarize
    };
});